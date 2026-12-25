# 第 3 步：按剪辑表切出精剪素材（裁掉软件界面、统一画幅、去静音、响度标准化）
# python py/cut.py <作品目录>              → proj/assets/main.mp4
# python py/cut.py <作品目录> <起> <止>    → proj/assets/part.mp4（只切正片的这一段，试看用；单位秒，按帧取整）
import sys, os, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # 便携版 Python 不认脚本所在的文件夹
from common import Work, FF, ENV


def main(d, a=None, b=None):
    w = Work(d)
    lay, seg = w.load('layout.json'), w.load('segments.json')
    OW, OH, fps = lay['out']['w'], lay['out']['h'], seg['fps']
    cb = int(w.cfg.get('screen_crop_bottom', 0) or 0)
    pad = (w.cfg.get('theme') or {}).get('paper', '#F3F1EE').lstrip('#')
    fr = lambda t: round(t * fps)
    # 剪辑段换成帧号；只要一段时按成片帧号截取
    S, o = [], 0
    lo, hi = (0, 1 << 40) if a is None else (int(a * fps + 0.001), int(b * fps + 0.999))
    for s in seg['segments']:
        n = fr(s['end'] - s['src']); x, y = max(lo, o), min(hi, o + n)
        if x < y: S.append((s['src'] + (x - o) / fps, s['src'] + (y - o) / fps))
        o += n
    want = sum(fr(e - s) for s, e in S)

    def crop_of(s):
        x, y, cw, ch = s['crop']
        if s['mode'] == 'screen' and cb: ch -= cb + (ch - cb) % 2
        return x, y, cw, ch

    def branch(c):
        x, y, cw, ch = c
        if abs(cw / ch - OW / OH) < 0.01:
            return f'crop={cw}:{ch}:{x}:{y},scale={OW}:{OH}:flags=lanczos'
        if cw / ch > OW / OH:
            sh = int(round(OW * ch / cw / 2)) * 2
            return f'crop={cw}:{ch}:{x}:{y},scale={OW}:{sh}:flags=lanczos,pad={OW}:{OH}:0:{(OH - sh) // 2}:color=0x{pad}'
        sw = int(round(OH * cw / ch / 2)) * 2
        return f'crop={cw}:{ch}:{x}:{y},scale={sw}:{OH}:flags=lanczos,pad={OW}:{OH}:{(OW - sw) // 2}:0:color=0x{pad}'

    def chains(G, base, off):  # 段太多时分成几节，免得表达式太长
        out = []
        for k in range(0, len(G), 25):
            ch = G[k:k + 25]
            t0 = ch[0][0] - base + off if k > 0 else -1.0
            t1 = G[k + 25][0] - base + off if k + 25 < len(G) else 1e9
            out.append(f'lt(t,{t0:.4f})+gte(t,{t1:.4f})+' + '+'.join(f'gte(t,{s - base + off:.4f})*lt(t,{e - base + off:.4f})' for s, e in ch))
        return out

    def video(G, name, gpu):
        """一节画面：每种裁法一条支路，按时间叠起来，再按剪辑段挑帧"""
        base = max(0.0, G[0][0] - 1.0); end = G[-1][1] + 0.5
        L = [s for s in lay['segments'] if s['e'] > base and s['s'] < end] or lay['segments'][-1:]
        crops = list(dict.fromkeys(crop_of(s) for s in L)); n = len(crops)
        pick = '[0:v]' + ','.join(f"select='{e}'" for e in chains(G, base, -0.005))  # 先挑帧再缩放，剪掉的部分不白算
        g = [f'{pick},split={n}' + ''.join(f'[s{i}]' for i in range(n)) if n > 1 else f'{pick}[s0]']
        g += [f'[s{i}]{branch(c)},setsar=1[b{i}]' for i, c in enumerate(crops)]
        last = 'b0'
        for i in range(1, n):
            en = '+'.join(f"gte(t,{s['s'] - base - 0.005:.4f})*lt(t,{s['e'] - base - 0.005:.4f})" for s in L if crop_of(s) == crops[i])
            g.append(f"[{last}][b{i}]overlay=0:0:enable='{en}'[o{i}]"); last = f'o{i}'
        g.append(f'[{last}]format=yuv420p,setpts=N/FRAME_RATE/TB[ov]')
        f = w.p(f'cut-{name}.filter'); open(f, 'w', encoding='utf-8').write(';\n'.join(g))
        enc = ['-c:v', 'h264_nvenc', '-preset', 'p1', '-rc', 'vbr', '-cq', '17', '-b:v', '0', '-forced-idr', '1'] if gpu else ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17']
        return [FF, '-hide_banner', '-v', 'error', '-y', '-ss', f'{base:.4f}', '-to', f'{end:.4f}', '-i', w.video, '-/filter_complex', f, '-map', '[ov]', *enc, '-bf', '0', '-g', '30', '-f', 'h264', w.p(f'cut-{name}.h264')]

    def audio():
        base = max(0.0, S[0][0] - 1.0)
        g = '[0:a]aresample=48000,asetnsamples=n=48:p=0,' + ','.join(f"aselect='{e}'" for e in chains(S, base, -0.0004)) + ',asetpts=N/SR/TB,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[oa]'
        f = w.p('cut-a.filter'); open(f, 'w', encoding='utf-8').write(g)
        return [FF, '-hide_banner', '-v', 'error', '-y', '-ss', f'{base:.4f}', '-to', f'{S[-1][1] + 0.5:.4f}', '-i', w.video, '-/filter_complex', f, '-map', '[oa]', '-c:a', 'aac', '-b:a', '192k', w.p('cut-a.m4a')]

    # 画面分几节同时切，声音单独一条（响度要整条一起算）
    gpu = bool(ENV.get('nvenc') and ENV.get('gpu') and os.environ.get('KB_RENDER') != 'cpu')
    K = max(1, min(3, (os.cpu_count() or 4) // 4, int(want / fps / 20) + 1)); G, size = [[] for _ in range(K)], 0
    for s, e in S:
        G[min(K - 1, int(size / max(1, want) * K))].append((s, e)); size += fr(e - s)
    G = [g for g in G if g]
    print(f"切片中（{'显卡' if gpu else 'CPU'}编码，{len(S)} 段，分 {len(G)} 节）…", flush=True)
    run = lambda c: subprocess.Popen(c, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    ps = [run(video(g, str(k), gpu)) for k, g in enumerate(G)] + [run(audio())]
    err = [p.communicate()[1].decode('utf-8', 'replace') for p in ps]
    for k, g in enumerate(G):
        if ps[k].returncode and gpu:  # 显卡同时开的路数有限，失败的改用处理器再来
            ps[k] = run(video(g, str(k), False)); err[k] = ps[k].communicate()[1].decode('utf-8', 'replace')
    bad = [e for p, e in zip(ps, err) if p.returncode]
    if bad: sys.exit('ffmpeg 失败：\n' + '\n'.join([l for l in bad[0].splitlines() if 'gte(t' not in l][-15:]))
    raw = w.p('cut.h264')
    with open(raw, 'wb') as f:
        for k in range(len(G)):
            with open(w.p(f'cut-{k}.h264'), 'rb') as h:
                while True:
                    x = h.read(1 << 22)
                    if not x: break
                    f.write(x)
    out = os.path.join(w.proj, 'assets', 'main.mp4' if a is None else 'part.mp4')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    r = subprocess.run([FF, '-hide_banner', '-v', 'error', '-y', '-r', str(fps), '-f', 'h264', '-i', raw, '-i', w.p('cut-a.m4a'), '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', out], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode: sys.exit('合并失败：\n' + r.stderr[-1500:])
    for f in [raw, w.p('cut-a.m4a')] + [w.p(f'cut-{k}.h264') for k in range(len(G))]: os.remove(f)
    got = int(subprocess.run([ENV['ffprobe'], '-v', 'error', '-select_streams', 'v', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', out], capture_output=True, text=True).stdout.strip() or 0)
    print(f'完成：{out}\n帧数 {got}（应为 {want}）{"✓ 对齐" if abs(got - want) <= 2 else "✗ 不一致，字幕会对不上，请检查"}')


if __name__ == '__main__':
    main(sys.argv[1], *map(float, sys.argv[2:4]))
