# 口播包装工具包 · Python 公共函数（只依赖 numpy + ffmpeg）
import json, os, subprocess, sys
import numpy as np

KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def env():
    p = os.environ.get('KB_ENV') or os.path.join(KIT, 'local-env.json')  # 组件清单由 server.mjs 告诉
    if not os.path.exists(p):
        sys.exit('还没检查环境：先运行 node tools/setup.mjs')
    return json.load(open(p, encoding='utf-8'))


ENV = env()
FF = ENV['ffmpeg']
FP = ENV['ffprobe']


class Work:
    """一个作品目录：config.json、work/、proj/"""

    def __init__(self, d):
        self.dir = os.path.abspath(d)
        self.cfg_path = os.path.join(self.dir, 'config.json')
        if not os.path.exists(self.cfg_path):
            sys.exit(f'找不到 {self.cfg_path}，先运行 node tools/new.mjs <作品目录> --video ... --srt ...')
        self.cfg = json.load(open(self.cfg_path, encoding='utf-8'))
        self.work = os.path.join(self.dir, 'work')
        self.proj = os.path.join(self.dir, 'proj')
        os.makedirs(self.work, exist_ok=True)

    def p(self, *a):
        return os.path.join(self.work, *a)

    def load(self, name, default=None):
        f = self.p(name)
        if not os.path.exists(f):
            if default is not None:
                return default
            sys.exit(f'缺少 {f}，前一步还没跑')
        return json.load(open(f, encoding='utf-8'))

    def save(self, name, obj):
        json.dump(obj, open(self.p(name), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    def save_cfg(self):
        json.dump(self.cfg, open(self.cfg_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    @property
    def video(self):
        return self.cfg['video']


def probe(path):
    r = subprocess.run([FP, '-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration',
                        '-of', 'json', path], capture_output=True, text=True, encoding='utf-8')
    j = json.loads(r.stdout)
    v = next(s for s in j['streams'] if s['codec_type'] == 'video')
    a, b = v['r_frame_rate'].split('/')
    return dict(w=v['width'], h=v['height'], fps=float(a) / float(b), dur=float(j['format']['duration']),
                audio=any(s['codec_type'] == 'audio' for s in j['streams']))


def frame(path, t, w=None, h=None):
    """抽一帧，返回 HxWx3 的 int 数组"""
    info = probe(path) if (w is None or h is None) else None
    w = w or info['w']; h = h or info['h']
    r = subprocess.run([FF, '-v', 'error', '-ss', f'{t:.3f}', '-i', path, '-frames:v', '1', '-s', f'{w}x{h}',
                        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True)
    return np.frombuffer(r.stdout, np.uint8).reshape(h, w, 3).astype(int)


def frames(path, w, h, fps=1, start=None, dur=None, gray=False):
    """按 fps 连续抽帧（低分辨率），返回 NxHxW(x3)"""
    a = [FF, '-v', 'error']
    if start is not None:
        a += ['-ss', f'{start:.3f}']
    a += ['-i', path]
    if dur is not None:
        a += ['-t', f'{dur:.3f}']
    a += ['-vf', f'fps={fps},scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'gray' if gray else 'rgb24', '-']
    r = subprocess.run(a, capture_output=True)
    c = 1 if gray else 3
    arr = np.frombuffer(r.stdout, np.uint8)
    n = len(arr) // (w * h * c)
    return arr[:n * w * h * c].reshape((n, h, w) if gray else (n, h, w, 3)).astype(int)


def run_ff(args, quiet=True):
    r = subprocess.run([FF, '-hide_banner', '-y'] + args, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode != 0:
        sys.exit('ffmpeg 失败：\n' + r.stderr[-2500:])
    return r.stderr
