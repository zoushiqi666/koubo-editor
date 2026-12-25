# 读画面上自带的字幕（可选组件 ocr：onnxruntime + PP-OCRv5 小模型，不联网）
# python py/ocr.py <作品目录> <组件目录> <视频> <x,y,w,h>  → work/ocr.json：{rows:[{s,e,raw,score}], box}
# 做法：只看字幕那条横带，画面上的字没变就跳过；先找字在哪，只取和字幕框同一条中线的那段，再认字
import sys, os, re, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from difflib import SequenceMatcher
from common import Work, FF, probe

FPS = 8


def load(d):
    sys.path.insert(0, d)
    import onnxruntime as ort
    o = ort.SessionOptions(); o.log_severity_level = 3
    det, rec = (ort.InferenceSession(os.path.join(d, f), o, providers=['CPUExecutionProvider']) for f in ('det.onnx', 'rec.onnx'))
    return det, rec, [''] + rec.get_modelmeta().custom_metadata_map['character'].split('\n') + [' ']


def runs(on, gap):
    """一串真假里连着为真的段，中间断开不超过 gap 的算一段"""
    out = []
    for i in np.where(on)[0]:
        if out and i - out[-1][1] <= gap: out[-1][1] = i + 1
        else: out.append([i, i + 1])
    return out


def shrink(im, h, w):
    """缩放到 h×w（双线性）"""
    H, W = im.shape; y = np.clip((np.arange(h) + 0.5) * H / h - 0.5, 0, H - 1); x = np.clip((np.arange(w) + 0.5) * W / w - 0.5, 0, W - 1)
    y0 = y.astype(int); x0 = x.astype(int); y1 = np.minimum(y0 + 1, H - 1); x1 = np.minimum(x0 + 1, W - 1); fy = (y - y0)[:, None]; fx = (x - x0)[None]
    return (im[y0][:, x0] * (1 - fx) + im[y0][:, x1] * fx) * (1 - fy) + (im[y1][:, x0] * (1 - fx) + im[y1][:, x1] * fx) * fy


class Reader:
    def __init__(self, d, cx):
        self.det, self.rec, self.chars = load(d); self.cx = cx

    def spots(self, im):
        """中线附近每一行字：[[y0,y1,[[x0,x1],…]],…]。同一行里只要和中间那块一样高、一样齐的，旁边背景里的小字不要"""
        H, W = im.shape; x = im.astype(np.float32) / 255
        x = np.stack([(x - m) / s for m, s in ((0.485, 0.229), (0.456, 0.224), (0.406, 0.225))])[None].astype(np.float32)
        p = self.det.run(None, {'x': x})[0][0, 0] > 0.3; c = int(self.cx); out = []
        for y0, y1 in runs(p[:, max(0, c - H):c + H].sum(1) > H * 0.3, 1):
            h = y1 - y0
            if h < 6: continue
            P = []
            for a, b in runs(p[y0:y1].any(0), h * 0.5):
                r = np.where(p[:, a:b].mean(1) > 0.4)[0]
                if b - a > h * 0.5 and len(r) and abs(r[0] - y0) < h * 0.25 and abs(r[-1] + 1 - y1) < h * 0.25: P.append([a, b])
            if P: out.append([y0, y1, P])
        return out

    def learn(self, ims):
        """先看几十张，记住字幕的字有多高"""
        L = [y1 - y0 for im in ims for y0, y1, P in self.spots(im) if any(abs((a + b) / 2 - self.cx) < 0.02 * im.shape[1] for a, b in P)]
        self.h = float(np.median(L)) if len(L) > 4 else None

    def where(self, im):
        """字幕在这条横带里的位置：[[y0,y1,x0,x1],…]，一行一个"""
        H, W = im.shape; out = []; c = self.cx
        for y0, y1, P in self.spots(im):
            h = y1 - y0
            if self.h and not 0.6 < h / self.h < 1.6: continue
            G = [(abs((P[i][0] + P[j][1]) / 2 - c), i - j, P[i][0], P[j][1]) for i in range(len(P)) for j in range(i, len(P)) if P[i][0] < c < P[j][1] and all(P[n + 1][0] - P[n][1] < h * 2.5 for n in range(i, j))]
            G = [g for g in G if g[0] < 0.025 * W]
            if G: _, _, a, b = min(G, key=lambda g: (g[0] > 0.012 * W, g[1])); p = max(2, int(max(h, self.h or 0) * 0.45)); out.append([max(0, y0 - p), min(H, y1 + p), max(0, a - p), min(W, b + p)])
        return out

    def read(self, im):
        w = max(48, round(im.shape[1] * 48 / im.shape[0])); x = (shrink(im.astype(np.float32), 48, w) / 127.5 - 1).astype(np.float32)
        p = self.rec.run(None, {'x': np.repeat(x[None, None], 3, 1)})[0][0]; k = p.argmax(1); keep = (k > 0) & np.concatenate([[True], k[1:] != k[:-1]])
        return tidy(''.join(self.chars[i] for i in k[keep])), float(p.max(1)[keep].mean()) if keep.any() else 0.0


def tidy(t):
    """全角字母数字换成半角，去掉两头的标点和汉字之间的空格"""
    t = re.sub('[Ａ-Ｚａ-ｚ０-９]', lambda m: chr(ord(m[0]) - 0xFEE0), t)
    return re.sub('(?<=[\u4e00-\u9fff]) +| +(?=[\u4e00-\u9fff])', '', t).strip(' ，。、；：,.;:·-_|')


def alike(a, b):
    return SequenceMatcher(None, a, b, False).ratio()


def group(L):
    """相邻时刻读出来差不多的算同一句，写法取把握最大的那种"""
    G = []
    for t, txt, sc in L:
        if not txt: continue
        g = G[-1] if G else None
        if g and t - g['t1'] < 0.45 and max(alike(txt, g['last']), alike(txt, max(g['v'], key=g['v'].get))) > 0.6: g['t1'] = t
        else: g = dict(t0=t, t1=t, v={}, sc={}); G.append(g)
        g['last'] = txt; g['v'][txt] = g['v'].get(txt, 0) + sc ** 4; g['sc'][txt] = max(sc, g['sc'].get(txt, 0))
    out = []
    for g in G:
        txt = max(g['v'], key=g['v'].get)
        if g['t1'] - g['t0'] < 0.2 or g['sc'][txt] < 0.6: continue  # 一闪而过或者认不清的不要
        out.append(dict(s=round(g['t0'], 3), e=round(g['t1'] + 1 / FPS, 3), raw=txt, score=round(g['sc'][txt], 3)))
    return out


def main(d, comp, video, box):
    w = Work(d); info = probe(video); X, Y, BW, BH = box
    y = max(0, int(Y)) & ~1; h = min(info['h'] - y, int(BH)) & ~1; hh = min(160, max(64, round(h / 32) * 32)); ww = round(info['w'] * hh / h / 32) * 32; k = info['w'] / ww
    R = Reader(comp, (X + BW / 2) / k); L = []; seen = None; at = []; ext = [X, X + BW]; n = -1; total = info['dur'] * FPS; txt = ('', 0.0)
    size = f'crop=iw:{h}:0:{y},scale={ww}:{hh}'
    r = subprocess.run([FF, '-v', 'error', '-i', video, '-an', '-vf', f"fps={60 / info['dur']:.5f},{size}", '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
    m = len(r) // (ww * hh); R.learn(np.frombuffer(r, np.uint8)[:m * ww * hh].reshape(m, hh, ww))
    p = subprocess.Popen([FF, '-v', 'error', '-i', video, '-an', '-vf', f'fps={FPS},{size}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(ww * hh)
        if len(b) < ww * hh: break
        n += 1; im = np.frombuffer(b, np.uint8).reshape(hh, ww); a, z = (at[0][2], at[0][3]) if at else (int(max(0, X / k)), int((X + BW) / k)); g = im[:, a:z].astype(np.int16)
        if seen is None or (not txt[0] and n % 4 == 0) or (np.abs(g - seen[:, a:z]) > 60).mean() > 0.012:  # 字那一块变了才重新认；没认出字时多看几眼
            seen = im.astype(np.int16); at = R.where(im); r = [R.read(im[q[0]:q[1], q[2]:q[3]]) for q in at]; r = [x for x in r if x[0]]
            txt = (' '.join(x[0] for x in r), min(x[1] for x in r)) if r else ('', 0.0)
            if txt[1] > 0.8: ext = [min(ext[0], *(q[2] * k for q in at)), max(ext[1], *(q[3] * k for q in at))]
        L.append((n / FPS, *txt))
        if n % 40 == 0: print(f'PROGRESS {n / total * 100:.0f} 正在读画面上的字　{" ".join(txt[0].split())[:18]}', flush=True)
    p.wait(); rows = group(L)
    w.save('ocr.json', dict(rows=rows, box=[int(ext[0]) & ~1, Y, (int(min(info['w'], ext[1]) - ext[0]) + 1) & ~1, BH])); print(f'读出 {len(rows)} 句')


if __name__ == '__main__':
    main(*sys.argv[1:4], [float(x) for x in sys.argv[4].split(',')])
