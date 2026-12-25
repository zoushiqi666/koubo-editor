# 比对两条视频的声音，算出新视频比旧视频晚几秒
# python py/align.py <旧视频> <新视频>  → 一行 JSON：{ok, offset, why}；旧视频的 t 秒 = 新视频的 t+offset 秒
import sys, os, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # 便携版 Python 不认脚本所在的文件夹
import numpy as np
from common import FF

SR = 4000


def sound(path):
    r = subprocess.run([FF, '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, np.int16).astype(np.float32)


def where(x, y):
    """x 这一小段在 y 里的位置（采样点）和像不像（0~1）"""
    n = 1 << int(np.ceil(np.log2(len(x) + len(y))))
    c = np.fft.irfft(np.fft.rfft(y, n) * np.conj(np.fft.rfft(x, n)), n)[:max(1, len(y) - len(x) + 1)]
    e = np.concatenate([[0], np.cumsum(y.astype(np.float64) ** 2)]); p = np.sqrt(np.maximum(1, e[len(x):len(x) + len(c)] - e[:len(c)]) * max(1, float((x.astype(np.float64) ** 2).sum())))
    k = int(np.argmax(c / p)); return k, float(c[k] / p[k])


def main(a, b):
    a, b = sound(a), sound(b)
    if len(a) < SR * 5 or len(b) < SR * 5: return dict(ok=False, why='有一条视频没有声音或太短')
    L = min(SR * 12, len(a) // 4); got = []
    for q in (0.12, 0.35, 0.6, 0.85):  # 从头到尾取四小段分别对，结果必须一致
        s = int((len(a) - L) * q); w = max(range(max(0, s - L), min(len(a) - L, s + L) + 1, L // 4), key=lambda i: float((a[i:i + L] ** 2).sum()))  # 附近声音最大的一段，避开停顿
        k, r = where(a[w:w + L], b); got.append(((k - w) / SR, r))
    good = [o for o, r in got if r > 0.4]
    if len(good) < 3: return dict(ok=False, why='两条视频的声音对不上，可能不是同一次录制', got=got)
    m = float(np.median(good))
    if sum(abs(o - m) < 0.06 for o in good) < 3 or max(abs(o - m) for o in good) > 0.5: return dict(ok=False, why='有的地方对得上、有的对不上：其中一条中间被剪过，没法整条替换', got=got)
    return dict(ok=True, offset=round(m, 3), got=got)


if __name__ == '__main__':
    print(json.dumps(main(sys.argv[1], sys.argv[2]), ensure_ascii=False))
