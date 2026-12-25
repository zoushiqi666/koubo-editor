# 把人从照片里抠出来（可选组件 matte：onnxruntime + BEN2，不联网）
# python py/matte.py <组件目录> <照片> <输出.png>  → 透明背景的 PNG，四周空的地方裁掉；最后一行打印 {"w","h","x","y"}，x、y 是留下的那块在原图的位置
import sys, os, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from common import FF, probe

N = 1024  # 模型固定吃 1024×1024


def alpha(d, photo):
    sys.path.insert(0, d)
    import onnxruntime as ort
    r = subprocess.run([FF, '-v', 'error', '-i', photo, '-frames:v', '1', '-vf', f'scale={N}:{N}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True)
    if len(r.stdout) != N * N * 3: sys.exit('这张照片打不开：' + r.stderr.decode('utf-8', 'replace')[-300:])
    x = (np.frombuffer(r.stdout, np.uint8).reshape(N, N, 3) / 255 - (0.485, 0.456, 0.406)) / (0.229, 0.224, 0.225)
    o = ort.SessionOptions(); o.log_severity_level = 3; o.enable_cpu_mem_arena = False; o.enable_mem_pattern = False  # 少占内存，峰值约 2.3 GB
    s = ort.InferenceSession(os.path.join(d, 'model.onnx'), o, providers=['CPUExecutionProvider'])
    return s.run(None, {s.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0, 0]


def solid(a):
    """只留大块的人，旁边零星的影子去掉。在 128×128 的小图上找连在一起的块"""
    k = N // 128; m = a.reshape(128, k, 128, k).mean((1, 3)) > 0.4; seen = np.zeros_like(m); B = []
    for p in zip(*np.where(m)):
        if seen[p]: continue
        seen[p] = True; q = [p]
        for y, x in q:
            for c in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= c[0] < 128 and 0 <= c[1] < 128 and m[c] and not seen[c]: seen[c] = True; q.append(c)
        B.append(q)
    if not B or max(map(len, B)) < 100: sys.exit('照片里没找到人，换一张主体清楚一点的')
    keep = np.zeros((128, 128), bool)
    for q in B:
        if len(q) > 0.05 * max(map(len, B)): keep[tuple(zip(*q))] = True
    for _ in range(4):  # 往外放宽一圈，留住头发丝
        e = keep.copy(); e[1:] |= keep[:-1]; e[:-1] |= keep[1:]; e[:, 1:] |= keep[:, :-1]; e[:, :-1] |= keep[:, 1:]; keep = e
    return np.clip((a - 0.03) / 0.94, 0, 1) * keep.repeat(k, 0).repeat(k, 1)


def main(d, photo, out):
    i = probe(photo); a = solid(alpha(d, photo)); W, H = i['w'], i['h']
    ys, xs = np.where(a > 0.1); x0, x1 = int(xs.min() * W / N), int((xs.max() + 1) * W / N); y0, y1 = int(ys.min() * H / N), int((ys.max() + 1) * H / N)
    r = subprocess.run([FF, '-v', 'error', '-y', '-i', photo, '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{N}x{N}', '-i', '-', '-filter_complex',
                        f'[1]scale={W}:{H}:flags=bicubic[a];[0]format=rgb24[p];[p][a]alphamerge,format=rgba,crop={x1 - x0}:{y1 - y0}:{x0}:{y0}', '-frames:v', '1', '-update', '1', out], input=(a * 255).astype(np.uint8).tobytes(), capture_output=True)
    if r.returncode: sys.exit('保存失败：' + r.stderr.decode('utf-8', 'replace')[-300:])
    print(json.dumps(dict(w=x1 - x0, h=y1 - y0, x=x0, y=y0)))


if __name__ == '__main__':
    main(*sys.argv[1:4])
