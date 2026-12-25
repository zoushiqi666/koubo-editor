# 本地识别：听声音出文字（可选组件 asr：sherpa-onnx + SenseVoice，不联网）
# python py/asr.py <作品目录> <组件目录> <视频>  → work/asr.json：{rows:[{s,e,raw}]}
import sys, os, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from common import Work, FF

SR = 16000; STOP = '。？！?!'; SOFT = '，、；：,;:'; MAX = 18


def parts(a, sil):
    """按停顿切成 15 秒以内的小段；一直没停顿的，在声音最小的地方切"""
    dur = len(a) / SR; L = []; t = 0.0
    for s, e in sorted(sil) + [[dur, dur]]:
        if s - t > 0.12: L.append([max(0, t - 0.12), min(dur, s + 0.12)])
        t = max(t, e)
    out = []
    for s, e in L:
        if out and s - out[-1][1] < 0.35 and e - out[-1][0] < 12: out[-1][1] = e; continue
        while e - s > 15:
            i = int((s + 8) * SR); w = a[i:int((s + 14) * SR)]; w = np.abs(w[:len(w) // 800 * 800]).reshape(-1, 800).mean(1); c = s + 8 + (int(w.argmin()) + 0.5) * 0.05; out.append([s, c]); s = c
        out.append([s, e])
    return out


def rows(tok, ts, s, e):
    """一段的字和时间 → 一句一句：遇到标点、停顿就断，太长的在最空的地方断"""
    T = [[c, s + t] for c, t in zip(tok, ts)]; cur = []; out = []
    size = lambda L: sum(1 if len(c) == 1 and ord(c) > 255 else 0.5 * len(c.strip()) for c, _ in L)
    def push(L):
        if not L: return
        if size(L) > MAX:
            gap = [(L[i][1] - L[i - 1][1] - abs(i - len(L) / 2) * 0.02, i) for i in range(3, len(L) - 2) if not (L[i][0].isascii() and L[i - 1][0].isascii() and not L[i][0].startswith(' '))]
            if gap: i = max(gap)[1]; push(L[:i]); push(L[i:]); return
        t = ''.join(c for c, _ in L).strip()
        if t: out.append(dict(s=round(max(s, L[0][1] - 0.06), 3), e=round(min(e, L[-1][1] + 0.3), 3), raw=t))
    for c, t in T:
        if c in STOP or (c in SOFT and size(cur) >= 5): push(cur); cur = []; continue
        if c in SOFT: continue
        if cur and t - cur[-1][1] > (1.5 if c.isascii() and cur[-1][0].isascii() and not c.startswith(' ') else 0.7): push(cur); cur = []
        cur.append([c, t])
    push(cur)
    for x, y in zip(out, out[1:]): x['e'] = min(x['e'], y['s'])
    return out


def main(d, comp, video):
    w = Work(d); sys.path.insert(0, comp); import sherpa_onnx
    r = subprocess.run([FF, '-v', 'error', '-i', video, '-vn', '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True); a = np.frombuffer(r.stdout, np.int16).astype(np.float32) / 32768
    if len(a) < SR: sys.exit('这个视频没有声音，听不出字')
    rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=os.path.join(comp, 'model.onnx'), tokens=os.path.join(comp, 'tokens.txt'), use_itn=True, language='zh', num_threads=max(2, min(8, (os.cpu_count() or 4) // 2)))
    P = parts(a, w.load('sil.json', [])); out = []
    for n, (s, e) in enumerate(P):
        st = rec.create_stream(); st.accept_waveform(SR, a[int(s * SR):int(e * SR)]); rec.decode_stream(st); x = st.result
        out += rows(x.tokens, x.timestamps, s, e)
        if n % 5 == 0: print(f'PROGRESS {n / len(P) * 100:.0f} 正在听　{x.text[:18]}', flush=True)
    w.save('asr.json', dict(rows=out)); print(f'听出 {len(out)} 句')


if __name__ == '__main__':
    main(*sys.argv[1:4])
