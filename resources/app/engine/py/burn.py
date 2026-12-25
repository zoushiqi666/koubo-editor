# 找画面里自带的字幕（烧在画面上、删不掉的那种）
# python py/burn.py <作品目录> [视频]  → work/burn.json：{found, box:[x,y,w,h]（原片像素）, spans:[[起,止],…]}
# 依据：字幕总在同一条横带里、左右居中、内容一直在换。软件界面和风景画面很难同时满足这三条
import sys, os, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # 便携版 Python 不认脚本所在的文件夹
import numpy as np
from common import Work, FF, probe

W = 640


def grab(path, vf, w, h):
    r = subprocess.run([FF, '-v', 'error', '-i', path, '-an', '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True)
    n = len(r.stdout) // (w * h)
    return np.frombuffer(r.stdout, np.uint8)[:n * w * h].reshape(n, h, w)


def strokes(f):
    """笔画边缘：左右相邻像素亮度差很大的地方"""
    return np.abs(np.diff(f.astype(np.int16), axis=2)) > 60


def changing(g, k):
    """只留下和前后几秒都不一样的笔画：不动的是界面，字幕过几秒一定换"""
    old = np.concatenate([g[k:2 * k], g[:-k]]); new = np.concatenate([g[k:], g[-2 * k:-k]])
    return g & ~old & ~new


def centered(g, least):
    """每帧每行：笔画够不够多，左右范围是不是以画面中线对称"""
    n, h, w = g.shape
    a = g.argmax(2); b = w - 1 - g[:, :, ::-1].argmax(2); wide = b - a
    m = w // 16; bins = g[:, :, :m * 16].reshape(n, h, m, 16).any(3).sum(2)  # 字是一个挨一个的，中间不会空一大截
    return (g.sum(2) >= least) & (np.abs((a + b) / 2 - w / 2) < 0.03 * w) & (wide < 0.9 * w) & (bins * 16 > wide * 0.6), a, b


def find(path, info):
    H = int(round(W * info['h'] / info['w'] / 2)) * 2
    fps = min(1, 300 / info['dur'])
    f = grab(path, f"fps={fps:.5f},scale={W}:{H}:flags=area", W, H)
    if len(f) < 10: return None
    g = changing(strokes(f), max(1, round(4 * fps)))
    sym, a, b = centered(g, 8)
    rate = sym.mean(0)
    best = None; s = None
    for y in range(H // 2, H + 1):  # 只看下半部分
        on = y < H and rate[y] > 0.25
        if on and s is None: s = y
        if not on and s is not None:
            if 0.02 * H <= y - s <= 0.2 * H and (best is None or rate[s:y].mean() > best[2]): best = (s, y, float(rate[s:y].mean()))
            s = None
    if not best or best[2] < 0.4: return None
    y0, y1, score = best
    band = sym[:, y0:y1].mean(1) > 0.4  # 哪些帧有字
    ext = np.array([(np.median(a[i, y0:y1][sym[i, y0:y1]]), np.median(b[i, y0:y1][sym[i, y0:y1]])) for i in np.where(band)[0]])
    if band.mean() < 0.3 or len(ext) < 5 or (ext[:, 1] - ext[:, 0]).std() < 0.02 * W: return None  # 长度从来不变的是台标、标题
    return dict(y0=y0 / H, y1=y1 / H, x0=float(np.percentile(ext[:, 0], 2)) / W, x1=float(np.percentile(ext[:, 1], 98)) / W, score=round(score, 3), rate=round(float(band.mean()), 3))


def spans(path, info, r):
    """什么时候有字：每秒看 5 次，挨得近的连起来，免得一闪一闪"""
    y = int(max(0, r['y0'] - 0.005) * info['h']) & ~1; h = min(info['h'] - y, int((r['y1'] - r['y0'] + 0.01) * info['h'])) & ~1
    k = W / info['w']; hh = max(8, int(round(h * k)))
    g = changing(strokes(grab(path, f"fps=5,crop=iw:{h}:0:{y},scale={W}:{hh}:flags=area", W, hh)), 20)
    on = centered(g, 6)[0].mean(1) > 0.3
    out = []
    for i in np.where(on)[0]:
        s, e = max(0, i / 5 - 0.3), min(info['dur'], i / 5 + 0.5)
        if out and s - out[-1][1] < 1.5: out[-1][1] = e
        else: out.append([s, e])
    return [[round(float(s), 2), round(float(e), 2)] for s, e in out]


def detect(path):
    info = probe(path); r = find(path, info)
    if not r: return dict(found=False)
    w, h = info['w'], info['h']; px = 0.03 * w; py = (r['y1'] - r['y0']) * h * 0.45  # 字幕的底框比笔画大一圈
    half = max(w / 2 - r['x0'] * w, r['x1'] * w - w / 2) + px
    x = int(max(0, w / 2 - half)) & ~1; y = int(max(0, r['y0'] * h - py)) & ~1
    box = [x, y, int(min(w - x, half * 2)) & ~1, int(min(h - y, (r['y1'] - r['y0']) * h + py * 2)) & ~1]
    return dict(found=True, box=box, score=r['score'], rate=r['rate'], spans=spans(path, info, r))


if __name__ == '__main__':
    if len(sys.argv) > 2:
        d = detect(sys.argv[2]); d['spans'] = len(d.get('spans', [])); print(json.dumps(d))
    else:
        w = Work(sys.argv[1]); d = detect(w.video); w.save('burn.json', d); print('自带字幕' if d['found'] else '没有自带字幕', d.get('box', ''))
