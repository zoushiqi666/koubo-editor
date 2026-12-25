// 用自己的渲染器（render.cjs）出片：分块、几个进程一起画、没变的块复用、最后和声音合到一起
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { r3 } from './core.mjs';

const FPS = 30;
/** 把 [a, b) 帧切成 1.5~5 秒的小块，尽量切在剪辑点上：前面删了一句，后面的块还能对上 */
export function chunksOf(T, segs, a, b) {
  const marks = new Set([Math.round(T.INTRO * FPS), Math.round((T.INTRO + T.MAIN) * FPS)]); let o = Math.round(T.INTRO * FPS);
  for (const s of segs) { marks.add(o); o += Math.round((s.end - s.src) * FPS); }
  const out = []; let s = a;
  for (const m of [...marks].filter((x) => x > a && x < b).sort((x, y) => x - y).concat(b)) {
    while (m - s > 150) { out.push([s, s + 90]); s += 90; }
    if (m - s >= 45 || m === b) { if (m > s) out.push([s, m]); s = m; }
  }
  return out;
}
/** 每块用到原片的哪些帧（同样的原片帧 = 同样的画面） */
export function srcOf(T, segs, chunks) {
  const IN = Math.round(T.INTRO * FPS); let o = 0; const L = segs.map((s) => { const n = Math.round((s.end - s.src) * FPS), r = [o, o + n, Math.round(s.src * FPS)]; o += n; return r; });
  return chunks.map(([a, b]) => { const x = a - IN, y = b - IN; return L.filter((l) => l[0] < y && l[1] > x).map((l) => { const s = Math.max(x, l[0]); return [s - x, Math.min(y, l[1]) - s, l[2] + s - l[0]].join(':'); }).join(','); });
}
export const packets = async (api, FP, f) => {
  const j = JSON.parse(await api.run(FP, ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height:packet=pos,size,flags,pts_time', '-of', 'json', f], { keep: true }));
  return { w: j.streams[0].width, h: j.streams[0].height, pk: j.packets.map((p) => [+p.pos, +p.size, p.flags[0] === 'K' ? 1 : 0, Math.round(+p.pts_time * FPS)]) };
};
export const QUALITY = {
  hi: { name: '高清 1080p', scale: 1, cq: 19, crf: 18 },
  small: { name: '更小文件 1080p', scale: 1, cq: 28, crf: 25 },
  fast: { name: '快速样片 720p', scale: 2 / 3, cq: 25, crf: 23 },
};
export const encArgs = (q, nv) => ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', ...(nv ? ['-c:v', 'h264_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', String(q.cq), '-b:v', '0', '-forced-idr', '1'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(q.crf), '-forced-idr', '1']), '-bf', '0', '-g', '150', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];

// 三种画法，前一种在这台电脑上画不出来就换下一种，关软件前都记着，不再白试
const WAYS = ['正常画', '不用显卡画', '一张张截图（最慢但最稳）']; let way = 0;
const isEnc = (e) => /编码/.test(e.message);
/** 换到下一种画法；换不了返回 false */
function lower(api, used, e) { if (api.stopped?.() || isEnc(e) || used >= 2) return false; way = Math.max(way, used + 1); api.log?.(`“${WAYS[used]}”没成功（${e.message}），改成“${WAYS[way]}”`); return true; }
const level = (job) => Math.max(way, job.cpu ? 1 : 0), withWay = (job, w) => ({ ...job, cpu: w > 0, snap: w > 1 });
/** 同时开几个画帧进程：看处理器核数，也看剩多少内存 */
export const procs = () => Math.max(1, Math.min(3, Math.floor(os.cpus().length / 6), Math.floor(os.freemem() / 1.2e9)));
export async function spawnDraw(api, dir, name, job, on) { for (;;) { const w = level(job); try { return await once(api, dir, name, withWay(job, w), on); } catch (e) { if (!lower(api, w, e)) throw e; } } }
/** 起一个画帧进程，结果从 out 文件里拿 */
async function once(api, dir, name, job, on) {
  const f = path.join(dir, name + '.json'), out = path.join(dir, name + '.out.json'); fs.rmSync(out, { force: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kbdraw-')); // 浏览器数据目录每次用新的：重复用久了会卡在第一帧
  fs.writeFileSync(f, JSON.stringify({ ...job, tmp, out }));
  let buf = ''; try { await api.run(process.execPath, ['--render', f], { ok: [1], env: { ELECTRON_RUN_AS_NODE: undefined }, on: (s) => { buf += s; const L = buf.split('\n'); buf = L.pop(); for (const l of L) { const m = /^F (\d+)\/(\d+)/.exec(l); if (m && !api.stopped?.()) on?.(+m[1], +m[2]); } } }); } finally { fs.promises.rm(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => {}); }
  const r = JSON.parse(fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '{"error":"画帧进程没有结果"}'); fs.rmSync(f, { force: true }); fs.rmSync(out, { force: true });
  if (r.error) throw new Error(r.error); return r;
}
/** 画出 chunks 对应的整段画面，返回 { file: 裸 h264, drawn: 实际画了几帧 } */
let noNv = false; // 这次打开软件期间，显卡编码失败过
export async function drawVideo(api, o) {
  const { dir, tick, nv, cpu } = o, cache = path.join(dir, 'blocks'); fs.mkdirSync(cache, { recursive: true });
  for (const f of fs.readdirSync(cache)) if (/^t\d/.test(f)) fs.rmSync(path.join(cache, f), { force: true }); // 上次中断留下的半成品
  let enc = encArgs(o.q, nv && !noNv), keys = null, drawn = 0;
  for (let n = 0; ; n++) { // 有哪份没画成，就换个画法把剩下的补上，画好的留着
    const of = Math.min(procs(), Math.ceil(o.chunks.length / 3)), P = Array.from({ length: of }, () => [0, 0]), w = level({ cpu });
    const job = withWay({ proj: o.proj, fps: FPS, scale: o.q.scale, ff: o.ff, cache, chunks: o.chunks, src: o.src, salt: o.salt + JSON.stringify(enc), enc, video: o.video, of }, w);
    const rs = await Promise.allSettled(P.map((p, part) => once(api, dir, 'draw' + part, { ...job, part }, (a, b) => { P[part] = [a, b]; tick(P.reduce((s, x) => s + x[0], 0), P.reduce((s, x) => s + x[1], 0)); }))), bad = rs.find((r) => r.status === 'rejected')?.reason;
    for (const r of rs) if (r.value) { keys = r.value.keys; drawn += r.value.drawn; }
    if (!bad && keys.every((k) => fs.existsSync(path.join(cache, k + '.h264')))) break;
    if (api.stopped?.() || n > 4) throw bad || new Error('有几段画面没画出来');
    if (bad && isEnc(bad) && enc.includes('h264_nvenc')) { noNv = true; enc = encArgs(o.q, false); api.log('显卡编码没成功，改用处理器编码：' + bad.message); } else if (bad && !lower(api, w, bad)) throw bad;
  }
  const file = path.join(dir, 'video.h264'), fd = fs.openSync(file, 'w');
  for (const k of keys) fs.writeSync(fd, fs.readFileSync(path.join(cache, k + '.h264'))); fs.closeSync(fd);
  const now = Date.now(); for (const k of keys) fs.utimesSync(path.join(cache, k + '.h264'), new Date(now), new Date(now));
  return { file, drawn, total: o.chunks.reduce((s, [a, b]) => s + b - a, 0) };
}
/** 只留最近两周用过、总共不超过 2 GB 的小块 */
export function trimBlocks(dir) {
  const c = path.join(dir, 'blocks'); if (!fs.existsSync(c)) return; let sum = 0;
  for (const f of fs.readdirSync(c).map((n) => ({ f: path.join(c, n), s: fs.statSync(path.join(c, n)) })).sort((a, b) => b.s.mtimeMs - a.s.mtimeMs)) { sum += f.s.size; if (sum > 2 ** 31 || Date.now() - f.s.mtimeMs > 14 * 864e5) fs.rmSync(f.f, { force: true }); }
}
/** 声音：人声 + 片头那句 + 配乐 + 音效；main 可能只切了一段（off：它从正片第几秒开始） */
export function audioArgs({ T, main, off = 0, bgm, sfx, from, to }) {
  const inp = [], g = [], out = [], add = (f, ...pre) => { inp.push(...pre, '-i', f); return inp.filter((x) => x === '-i').length - 1; }, len = r3(to - from);
  const at = (src, start, dur, ms, vol, n) => { // 把 src 的 [ms, ms+dur] 放到 start；和 [from, to] 没交集的跳过
    let s = start - from; if (s + dur <= 0 || s >= len) return; if (s < 0) { ms -= s; dur += s; s = 0; }
    g.push(`${src}atrim=${r3(ms)}:${r3(ms + dur)},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${vol === 1 ? '' : `,volume=${vol}`},adelay=${Math.round(s * 1000)}:all=1[m${n}]`); out.push(`[m${n}]`);
  };
  let n = 0; const m = add(main), hook = T.INTRO && T.hookDur && off <= T.hookSrc; if (hook) g.push(`[${m}:a]asplit[mA][mB]`);
  at(hook ? '[mA]' : `[${m}:a]`, T.INTRO + off, T.MAIN - off, 0, 1, n++); if (hook) { const k = out.length; at('[mB]', T.HOOK_LEAD, T.hookDur, T.hookSrc - off, 1, n++); if (out.length === k) g.push('[mB]anullsink'); if (!out.includes('[m0]')) g.push('[mA]anullsink'); }
  if (bgm) at(`[${add(bgm)}:a]`, 0, T.TOTAL, 0, 1, n++);
  const by = new Map(); for (const s of sfx) if (s[0] < to && s[0] + s[3] > from) by.set(s[1], [...(by.get(s[1]) || []), s]);
  for (const [f, L] of by) { const i = add(f); g.push(`[${i}:a]asplit=${L.length}${L.map((_, k) => `[s${i}_${k}]`).join('')}`); L.forEach((s, k) => at(`[s${i}_${k}]`, s[0], s[3], 0, s[2], n++)); }
  // apad 一定要写补到多长：不写的话，只差几毫秒时 ffmpeg 会随机空转，导出就卡在这里
  g.push(out.length ? `${out.join('')}amix=inputs=${out.length}:normalize=0:dropout_transition=0:duration=longest,apad=whole_dur=${len},atrim=0:${len},alimiter=limit=0.97:level=0:latency=1[a]` : `anullsrc=r=48000:cl=stereo,atrim=0:${len}[a]`);
  return { inp, graph: g.join(';\n') };
}
/** 截单张图：shots 见 render.cjs 的 doShots；返回每张图里 js 的结果 */
export const drawShots = async (api, dir, name, shots, o = {}) => { fs.mkdirSync(dir, { recursive: true }); return (await spawnDraw(api, dir, name, { shots, fps: FPS, scale: 1, ...o })).res; };
