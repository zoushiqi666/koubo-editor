# 第 1 步：识别画面布局（PPT 编辑界面 / 全屏放映（含黑边）/ 桌面录屏），精确到帧；顺便从画面里取主色
# 用法：python py/layout.py <作品目录>
# 产出：work/layout.json、work/frames/src_*.jpg（原片总览图，给 AI 看内容）、config.json 里的 theme（如果还没有）
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # 便携版 Python 不认脚本所在的文件夹
import numpy as np
from common import Work, probe, frames, frame, run_ff, FF

TW, TH = 192, 108


def runs(b):
    """布尔数组里连续 True 的区间 [(s,e)]"""
    out, s = [], None
    for i, v in enumerate(list(b) + [False]):
        if v and s is None: s = i
        if not v and s is not None: out.append((s, i)); s = None
    return out


def close(b, g):
    """把 True 之间不超过 g 的小缺口补上（幻灯片里偶尔有和工作区同色的细线）"""
    b = np.array(b, bool).copy(); idx = np.where(b)[0]
    for a, c in zip(idx, idx[1:]):
        if 1 < c - a <= g + 1: b[a:c] = True
    return b


def detect(f):
    H, W = f.shape[:2]
    mx, mn = f.max(2), f.min(2)
    # 1) 黑边（全屏放映、比例不同的录屏）
    dark = mx < 22
    cd, rd = dark.mean(0) > 0.97, dark.mean(1) > 0.97
    if not cd.all():
        l = int(np.argmin(cd)); r = int(np.argmin(cd[::-1])); t = int(np.argmin(rd)); b = int(np.argmin(rd[::-1]))
        w, h = W - l - r, H - t - b
        if (l + r > 0.04 * W or t + b > 0.04 * H) and w * h > 0.3 * W * H and 1.15 < w / h < 2.4:
            return 'full', (l, t, w, h)
    # 2) 编辑界面：大片单色灰工作区包着一张幻灯片
    gray = (mx - mn) <= 6
    val = f.mean(2).round().astype(int)
    cand = val[gray & (((val > 120) & (val < 246)) | ((val > 20) & (val < 95)))]
    if len(cand) > 0.06 * W * H:
        c = int(np.bincount(cand).argmax())
        mask = gray & (np.abs(val - c) <= 4)
        r0, r1 = int(0.12 * H), int(0.88 * H)
        cf = mask[r0:r1].mean(0)
        best = None
        for s, e in runs(close(cf < 0.5, max(2, W // 64))):
            if s > 0 and e < W and cf[s - 1] >= 0.5 and cf[e] >= 0.5 and (best is None or e - s > best[1] - best[0]):
                best = (s, e)
        if best:
            c0, c1 = best
            rf = mask[:, c0:c1].mean(1)
            rb = None
            # 幻灯片所在的行：框内不是工作区，而框左右两侧紧挨着的是工作区（这样能把顶上的功能区排除掉）
            k = max(3, W // 32)
            side = (mask[:, max(0, c0 - k):c0].mean(1) > 0.3) | (mask[:, c1:c1 + k].mean(1) > 0.3)
            mid, g = H // 2, max(2, H // 36)
            rr = runs(rf < 0.5)
            hit = [i for i, (s, e) in enumerate(rr) if s <= mid < e]
            if hit:
                i = j = hit[0]
                # 只跨过幻灯片内部的细缝：缺口另一侧的行两旁仍是工作区才并进来
                while i > 0 and rr[i][0] - rr[i - 1][1] <= g and side[rr[i - 1][1] - 1]: i -= 1
                while j < len(rr) - 1 and rr[j + 1][0] - rr[j][1] <= g and side[rr[j + 1][0]]: j += 1
                s, e = rr[i][0], rr[j][1]
                while s < e and not side[s]: s += 1      # 去掉顶上连着的功能区
                while e > s and not side[e - 1]: e -= 1  # 去掉底下连着的状态栏
                rb = (s, e)
            if rb:
                w, h = c1 - c0, rb[1] - rb[0]
                if w > 0.35 * W and h > 0.35 * H and 1.2 < w / h < 2.0:
                    return 'editor', (c0, rb[0], w, h)
    return 'screen', (0, 0, W, H)


CLUSTERS = []  # [(mode, rect)]，框的位置差 3% 以内算同一种布局


def key(mode, rect, W, H):
    for n, (m, r) in enumerate(CLUSTERS):
        if m == mode and all(abs(a - b) <= 0.03 * (W if i % 2 == 0 else H) for i, (a, b) in enumerate(zip(r, rect))):
            return n
    CLUSTERS.append((mode, rect))
    return len(CLUSTERS) - 1


def theme_from(samples):
    px = np.concatenate([s.reshape(-1, 3) for s in samples]).astype(float)
    mx, mn = px.max(1), px.min(1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)
    sel = px[(sat > 0.45) & (mx > 90)]
    if len(sel) < 0.003 * len(px):
        return None
    r, g, b = sel[:, 0], sel[:, 1], sel[:, 2]
    m = sel.max(1); d = m - sel.min(1) + 1e-6
    hue = np.where(m == r, ((g - b) / d) % 6, np.where(m == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    bins = (hue // 15).astype(int) % 24
    top = np.bincount(bins, minlength=24).argmax()
    col = np.median(sel[bins == top], axis=0)
    hexc = lambda c: '#%02X%02X%02X' % tuple(int(max(0, min(255, v))) for v in c)
    return dict(main=hexc(col * 0.92), main2=hexc(col * 0.92 + (255 - col * 0.92) * 0.18), deep=hexc(col * 0.62),
                ink='#241815', paper='#F5F0EA', auto=True)


def main(d):
    w = Work(d)
    info = probe(w.video)
    W, H, fps, dur = info['w'], info['h'], info['fps'], info['dur']
    print(f'原片 {W}x{H} {fps:.2f}fps {dur:.1f}s，按秒抽帧分析…')
    th = frames(w.video, TW, TH, fps=1)
    keys, dets = [], []
    for f in th:
        m, r = detect(f)
        keys.append(key(m, r, TW, TH)); dets.append((m, r))
    # 连续相同的秒合并
    segs = []
    for i, k in enumerate(keys):
        if segs and segs[-1]['k'] == k: segs[-1]['e'] = i + 1
        else: segs.append(dict(k=k, s=i, e=i + 1))
    # 每种布局在原分辨率下精确测一次框
    exact = {}
    for k in {s['k'] for s in segs}:
        ts = [s for s in segs if s['k'] == k]
        longest = max(ts, key=lambda s: s['e'] - s['s'])
        rects = []
        for t in np.linspace(longest['s'] + 0.3, longest['e'] - 0.3, num=min(3, longest['e'] - longest['s']) or 1):
            m, r = detect(frame(w.video, min(float(t), dur - 0.3), W, H))
            if m == CLUSTERS[k][0]: rects.append(r)
        if not rects:
            sx, sy = W / TW, H / TH; r = dets[longest['s']][1]
            rects = [(round(r[0] * sx), round(r[1] * sy), round(r[2] * sx), round(r[3] * sy))]
        x, y, ww, hh = [int(np.median([r[i] for r in rects])) for i in range(4)]
        ww -= ww % 2; hh -= hh % 2
        exact[k] = (CLUSTERS[k][0], [x, y, ww, hh])
    # 帧级别精修切换点
    def cls(f):
        m, r = detect(f); return key(m, r, TW, TH)
    bounds = []
    prev = 0.0
    for a, b in zip(segs, segs[1:]):
        # 在采样点前后各 1 秒逐帧找：最后一个“旧布局”帧的下一帧就是切换点（中间的过渡动画算新布局）
        t0 = max(prev, b['s'] - 1.0)
        fr = frames(w.video, TW, TH, fps=fps, start=t0, dur=b['s'] + 1.0 - t0)
        ks = [cls(f) for f in fr]
        first_b = next((i for i, k in enumerate(ks) if k == b['k']), len(ks))
        last_a = max((i for i, k in enumerate(ks[:first_b]) if k == a['k']), default=-1)
        t = round((t0 + (last_a + 1) / fps) * fps) / fps
        t = min(max(t, prev + 1 / fps), b['s'] + 1.0)
        bounds.append(t); prev = t
    out = []
    for n, s in enumerate(segs):
        st = 0.0 if n == 0 else bounds[n - 1]
        en = round(dur * fps) / fps if n == len(segs) - 1 else bounds[n]
        mode, rect = exact[s['k']]
        if out and out[-1]['mode'] == mode and out[-1]['crop'] == rect: out[-1]['e'] = en; continue
        out.append(dict(s=round(st, 4), e=round(en, 4), mode=mode, crop=rect))
    # 素材画幅：讲课画面（幻灯片）占主导就用幻灯片比例，否则用录屏比例
    tot = {}
    for s in out:
        k = (s['mode'] != 'screen'); tot.setdefault(k, {}); a = round(s['crop'][2] / s['crop'][3], 3)
        tot[k][a] = tot[k].get(a, 0) + s['e'] - s['s']
    slide = tot.get(True, {}); screen = tot.get(False, {})
    if sum(slide.values()) >= 0.3 * dur:
        aspect = max(slide, key=slide.get)
    else:
        aspect = max(screen, key=screen.get) if screen else W / H
    OH = 1080; OW = min(1920, int(round(OH * aspect / 2)) * 2)
    lay = dict(src=dict(w=W, h=H, fps=fps, dur=dur), aspect=round(OW / OH, 4), out=dict(w=OW, h=OH), segments=out)
    w.save('layout.json', lay)
    print(f'素材统一成 {OW}x{OH}（比例 {OW / OH:.3f}），{len(out)} 段：')
    for s in out:
        print(f"  {s['s']:8.2f}-{s['e']:8.2f}  {dict(editor='PPT编辑界面', full='全屏/黑边', screen='桌面录屏')[s['mode']]}  裁 {s['crop']}")
    # 主色
    if not w.cfg.get('theme') or w.cfg['theme'].get('auto'):
        samp = []
        for s in out:
            if s['mode'] == 'screen': continue
            x, y, ww, hh = s['crop']
            for t in np.linspace(s['s'] + 0.5, s['e'] - 0.5, num=3):
                f = th[min(len(th) - 1, int(t))]
                sx, sy = TW / W, TH / H
                samp.append(f[int(y * sy):int((y + hh) * sy), int(x * sx):int((x + ww) * sx)])
        t = theme_from(samp) if samp else None
        if t:
            w.cfg['theme'] = t; w.save_cfg(); print('从画面取到主色', t['main'], '（写进 config.json 的 theme，可以手改）')
        elif not w.cfg.get('theme'):
            w.cfg['theme'] = dict(main='#2B5FD9', main2='#4C7DF0', deep='#1A3A8A', ink='#1E2230', paper='#F3F5F9', auto=True); w.save_cfg()
            print('画面里没有明显主色，用默认蓝色主题')
    # 原片总览图（每 20 秒一帧，6x5 一张），给 AI 看讲到哪一页
    os.makedirs(w.p('frames'), exist_ok=True)
    step = 20
    run_ff(['-i', w.video, '-vf', f"fps=1/{step},scale=320:-2,drawtext=text='%{{pts\\:hms}}':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=6x5",
            os.path.join(w.p('frames'), 'src_%02d.jpg')])
    print(f'原片总览图：work/frames/src_*.jpg（每格 {step} 秒，左上角是原片时间）')


if __name__ == '__main__':
    main(sys.argv[1])
