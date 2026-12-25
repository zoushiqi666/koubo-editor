# 录屏段落的自动放大候选：直接在原片上找“哪里有变化”（点击、打字、弹窗），再看鼠标停在哪。时间是原片秒数，坐标是裁剪后素材的像素
# python follow_src.py <作品目录>  → work/follow.json：[{t, t1, x, y, s 合适的倍数}]
import sys, os, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # 便携版 Python 不认脚本所在的文件夹
import numpy as np
from common import Work, FF

FW, FH, FPS, B = 480, 304, 5, 8  # 分析用的画面大小、每秒几帧、每格几像素
GW, GH = FW // B, FH // B


def spots(d):
    """变化的格子连成一块一块，返回 [(x0, y0, x1, y1, 变化的像素数)]，单位是格"""
    g = d.reshape(GH, B, GW, B).sum((1, 3))
    left, out = set(zip(*np.nonzero(g > 3))), []
    while left:
        q = [left.pop()]; ys, xs, n = [], [], 0
        while q:
            y, x = q.pop(); ys.append(y); xs.append(x); n += int(g[y, x])
            for a in range(y - 2, y + 3):
                for b in range(x - 2, x + 3):
                    if (a, b) in left: left.discard((a, b)); q.append((a, b))
        out.append((min(xs), min(ys), max(xs) + 1, max(ys) + 1, n))
    return out


def main(d):
    w = Work(d)
    lay = w.load('layout.json')
    OW, OH = lay['out']['w'], lay['out']['h']
    sx, sy = OW / GW, OH / GH
    act = np.zeros(FW)  # 每一列一共动了多少：真人出镜时人在哪边，字卡就放另一边
    out, burn = [], w.load('burn.json', {}).get('box')  # 画面自带的字幕一直在变，那一块不看
    for g in lay['segments']:
        if g['mode'] != 'screen' or g['e'] - g['s'] < 4: continue
        x, y, cw, ch = g['crop']
        c = subprocess.Popen([FF, '-v', 'error', '-ss', f"{g['s']:.3f}", '-i', w.video, '-t', f"{g['e'] - g['s']:.3f}",
                              '-vf', f'fps={FPS},crop={cw}:{ch}:{x}:{y},scale={FW}:{FH}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        skip = np.zeros((FH, FW), bool)
        if burn: skip[max(0, int((burn[1] - y - 4) / ch * FH)):max(0, int((burn[1] + burn[3] - y + 4) / ch * FH) + 1), :] = True
        last, ev, mouse, k = None, [], None, -1  # mouse：鼠标最近在哪（格）
        def settle(e, now):
            """变完以后和变之前比：留下来的变化才算数，鼠标路过、闪一下的不算"""
            a, b, c, d = int(e['y0'] * B), int(e['y1'] * B), int(e['x0'] * B), int(e['x1'] * B)
            e['keep'] = int((np.abs(now[a:b, c:d] - e.pop('was')[a:b, c:d]) > 22).sum())
        while True:
            raw = c.stdout.read(FW * FH)
            if len(raw) < FW * FH: break
            fr = np.frombuffer(raw, np.uint8).reshape(FH, FW).astype(np.int16); k += 1
            if last is None: last = fr; continue
            diff = np.abs(fr - last) > 22; diff[skip] = False; prev, last = last, fr
            if diff.mean() < 0.5: act += diff.mean(0)
            for e in ev[-6:]:
                if 'was' in e and k / FPS + g['s'] - e['t1'] >= 0.6: settle(e, fr)
            if not diff.any() or diff.mean() > 0.5: continue
            L = spots(diff)
            small = [s for s in L if s[2] - s[0] <= 5 and s[3] - s[1] <= 5 and s[4] < 420]
            big = [s for s in L if s not in small]
            mid = lambda s: ((s[0] + s[2]) / 2, (s[1] + s[3]) / 2)
            if not big and 1 <= len(small) <= 2:  # 只有鼠标在动：离上次位置远的那块是新位置
                p = [mid(s) for s in small]
                mouse = p[0] if mouse is None or len(p) == 1 else max(p, key=lambda q: abs(q[0] - mouse[0]) + abs(q[1] - mouse[1]))
                continue
            use = big or [s for s in small if s[4] > 12]
            if not use: continue
            area = [s for s in use if s[4] >= 0.15 * max(q[4] for q in use)]  # 零星的小变化不算
            x0, y0, x1, y1 = min(s[0] for s in area), min(s[1] for s in area), max(s[2] for s in area), max(s[3] for s in area)
            t, cx, cy = g['s'] + k / FPS, (x0 + x1) / 2, (y0 + y1) / 2
            e = ev[-1] if ev else None
            if e and t - e['t1'] < 1.2 and abs(cx - (e['x0'] + e['x1']) / 2) < GW * 0.16 and abs(cy - (e['y0'] + e['y1']) / 2) < GH * 0.16:
                e['t1'] = t; e['n'] += 1
                e['x0'], e['x1'], e['y0'], e['y1'] = min(e['x0'], x0), max(e['x1'], x1), min(e['y0'], y0), max(e['y1'], y1)
            else:
                ev.append(dict(t0=t, t1=t, x0=x0, x1=x1, y0=y0, y1=y1, n=1, m=mouse, was=prev))
        c.wait()
        for e in ev:
            if 'was' in e: settle(e, last)
            if e['keep'] < 150: continue
            bw, bh = e['x1'] - e['x0'], e['y1'] - e['y0']; cx, cy = (e['x0'] + e['x1']) / 2, (e['y0'] + e['y1']) / 2; m = e['m']
            if bw > GW * 0.75 and bh > GH * 0.7 and not m: continue  # 整屏换页，没有重点
            if m and bw > GW * 0.5: cx, cy, bw, bh = m[0], m[1], GW * 0.45, GH * 0.45  # 点一下换了一大片：看鼠标点的地方
            elif m and abs(m[0] - cx) < GW * 0.25 and abs(m[1] - cy) < GH * 0.25: cx, cy = cx * 0.7 + m[0] * 0.3, cy * 0.7 + m[1] * 0.3
            s = float(np.clip(min(GW / (max(bw, 6) * 1.7), GH / (max(bh, 5) * 1.7)), 1, 2.4))  # 重点区域四周留些余地；区域越小推得越近
            if s < 1.3 or cy > GH * 0.96: continue  # 大半个屏幕都在变、任务栏在闪，算不上重点
            out.append(dict(t=round(e['t0'], 2), t1=round(e['t1'], 2), x=round(cx * sx), y=round(cy * sy), s=round(s, 2)))
    w.save('follow.json', out)
    n = FW // 4; w.save('sides.json', dict(l=round(float(act[:n].sum()), 1), r=round(float(act[-n:].sum()), 1)))
    print(f'放大候选 {len(out)} 个')


if __name__ == '__main__':
    main(sys.argv[1])
