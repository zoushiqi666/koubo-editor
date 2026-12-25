# 第 6 步（可选）：拼整片配乐，音量包络直接做进文件（片头钩子中等、标题抬起、正片压在人声下、片尾抬起淡出）
# python py/bgm.py <作品目录>
# config.json 的 "music"：
#   "D:/音乐/xxx.mp3" 或 ["a.mp3", "b.mp3"]   用你自己的音乐（推荐），多首会轮流接上
#   "musicgen"                                 用 py/musicgen.py 生成在 work/bgm/ 里的几段
#   null                                       不要配乐
import sys, os, json, glob, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # 便携版 Python 不认脚本所在的文件夹
import numpy as np
from common import Work, FF

SR = 44100


def decode(path):
    r = subprocess.run([FF, '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    x = np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(np.float64)
    # 去掉首尾的空白（MusicGen 偶尔会生成一段静音尾巴）
    win = SR // 10
    c = np.concatenate([[0], np.cumsum((x ** 2).mean(1))]); i = np.arange(len(x)) - win // 2
    rms = np.sqrt(np.maximum(0, c[np.clip(i + win, 0, len(x))] - c[np.clip(i, 0, len(x))]) / win)
    loud = np.where(rms > 10 ** (-45 / 20))[0]
    if len(loud): x = x[loud[0]:loud[-1] + 1]
    return x / (np.sqrt((x ** 2).mean()) + 1e-9) * 0.12


def main(d):
    w = Work(d)
    m = w.cfg.get('music')
    if not m: print('config.json 里 music 为空，不做配乐'); return
    files = sorted(glob.glob(w.p('bgm', 'seed*.wav'))) if m == 'musicgen' else ([m] if isinstance(m, str) else m)
    if not files: sys.exit('没有可用的音乐：music 填你的音乐文件路径，或先运行 python py/musicgen.py')
    T = w.load('timing.json')
    seeds = [decode(f) for f in files]
    XF = int(2.0 * SR)
    order = list(range(len(seeds)))
    total = T['TOTAL']
    out, k = np.zeros((0, 2)), 0
    while len(out) < total * SR:
        s = seeds[order[k % len(order)]]; k += 1
        if len(s) < XF * 2: continue
        if not len(out): out = s.copy(); continue
        f = np.linspace(0, 1, XF)[:, None]
        out[-XF:] = out[-XF:] * np.cos(f * np.pi / 2) + s[:XF] * np.sin(f * np.pi / 2)
        out = np.concatenate([out, s[XF:]])
    bed = out[:int(total * SR)]
    t = np.arange(len(bed)) / SR
    intro, main_end = T['INTRO'], T['INTRO'] + T['MAIN']
    hook_end = T['HOOK_LEAD'] + T['hookDur']
    ramp = lambda a, b, va, vb: np.clip((t - a) / max(b - a, 1e-3), 0, 1) * (vb - va) + va
    g = np.full(len(bed), 1.0)
    g = np.where(t < hook_end, 1.6, g)
    g = np.where((t >= hook_end) & (t < intro), ramp(hook_end, hook_end + 0.4, 1.6, 4.0), g)
    g = np.where((t >= intro - 0.6) & (t < intro + 1.5), ramp(intro - 0.6, intro + 1.5, 4.0, 1.0), g)
    g = np.where(t >= main_end - 1, ramp(main_end - 1, main_end + 0.8, 1.0, 4.0), g)
    g = g * np.clip((total - t) / 2.5, 0, 1) * np.clip(t / 0.4, 0, 1)
    y = bed * g[:, None] * 0.85
    peak = np.abs(y).max(); y = y / max(1, peak / 0.89)
    dst = os.path.join(w.proj, 'assets', 'bgm.m4a')
    p = subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '160k', dst],
                       input=y.astype(np.float32).tobytes())
    if p.returncode: sys.exit('写配乐失败')
    print(f'配乐 {len(y) / SR:.1f}s（{len(files)} 段音乐轮流）→ {dst}')


if __name__ == '__main__':
    main(sys.argv[1])
