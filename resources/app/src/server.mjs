// 口播剪辑台 · 本地服务（只监听 127.0.0.1，不联网，只用 Node 自带模块）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { parseSrt, edl, autoClean, autoPlan, followToOut, toEngine, toSrt, setSkin, tplTouched, burnShown, joinWords, r3 } from './core.mjs';
import * as DR from './draft.mjs';
import * as RD from './render.mjs';
import { coverApi } from './coverapi.mjs';
import { whoApi } from './whoapi.mjs';
import { draftArt, ipMovie } from './art.mjs';
import { allSkins, loadSkin } from '../engine/gen/skins/index.mjs';
import { ENV_FILE, RUNTIME } from '../engine/tools/where.mjs';
import * as IN from '../engine/tools/install.mjs';
import * as SX from '../engine/gen/sfx.mjs';
import { seriesApi } from './series.mjs';

const rj0 = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const APP = path.resolve(import.meta.dirname, '..'), ROOT = path.resolve(APP, '../..'), ENGINE = path.join(APP, 'engine'), TPL = path.join(APP, 'templates');
const VER = rj0(path.join(APP, 'package.json')).version;
const PORT = +(process.env.KB_PORT || 0);
const DATA = process.env.KB_DATA || path.join(process.env.APPDATA || APP, '口播剪辑台'), OLD = path.join(ROOT, '项目'); // OLD：1.0 把工程放在软件文件夹里
const rj = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (d !== undefined) return d; throw e; } };
const wj = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(o, null, 1)); fs.renameSync(t, f); };
const settings = rj(path.join(DATA, 'settings.json'), {});
let PROJECTS = process.env.KB_PROJECTS || settings.projectsDir || null;
const setting = (o) => { Object.assign(settings, o); process.env.KB_RENDER = settings.render || 'gpu'; wj(path.join(DATA, 'settings.json'), settings); };
process.env.KB_RENDER = settings.render || 'gpu'; // cut.py 也看这个
const gpu = () => !!NV && settings.render !== 'cpu'; // 默认用显卡，设置里可以改成处理器

// 运行环境：装好以前软件也能打开，界面会先带用户去安装
let E = null, FF, FP, PY, NV, HF, HFBIN, HFENV;
function initEnv() {
  E = null; process.env.KB_ENV = ENV_FILE; const e = rj(ENV_FILE, null); if (e) e.font = path.join(ENGINE, 'fonts/NotoSansSC-VF.ttf'); // 字体跟着软件走，换了新版也找得到
  if (!e || e.need.length || ![e.ffmpeg, e.ffprobe, e.font].every((f) => f && fs.existsSync(f)) || ![e.python].flat()[0]) return false;
  E = e; FF = e.ffmpeg; FP = e.ffprobe; PY = [e.python].flat(); NV = e.nvenc && e.gpu; HF = e.hyperframes;
  try { const b = rj(path.join(HF, 'package.json')).bin; HFBIN = path.join(HF, typeof b === 'string' ? b : b.hyperframes); if (!fs.existsSync(e.browser)) HFBIN = null; } catch { HFBIN = null; } // 备用渲染组件，可以不装
  HFENV = { HYPERFRAMES_FFMPEG_PATH: FF, HYPERFRAMES_FFPROBE_PATH: FP, HYPERFRAMES_BROWSER_PATH: E.browser, HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_NO_AUTO_INSTALL: '1' };
  return true;
}
initEnv();
// 选文件、回收站、系统通知由桌面主程序来做
const asks = new Map(); let askN = 0;
const host = (name, arg) => new Promise((ok, no) => { if (!process.send) return no(new Error('这个功能要在软件窗口里用')); asks.set(++askN, { ok, no }); process.send({ q: askN, name, arg }); });
process.on('message', (m) => { const a = asks.get(m.a); if (a) { asks.delete(m.a); m.e ? a.no(new Error(m.e)) : a.ok(m.v); } });
process.on('disconnect', () => { for (const j of jobs.values()) if (!j.done) kill(j); process.exit(0); }); // 主程序没了就跟着退，不留后台

const safe = (s) => String(s).replace(/[\\/:*?"<>|\r\n]/g, ' ').trim().slice(0, 60) || '未命名';
const dirOf = (id) => { if (!id || /[\\/]|^\.\.?$/.test(id)) throw new Error('工程名不对'); if (!PROJECTS) throw new Error('还没选工程放在哪个文件夹'); const [p, k] = id.split(':'); return !k ? path.join(PROJECTS, p) : path.join(PROJECTS, p, 'work', k === 'out' ? '导出' : path.join('对比', k)); };
/** 导出用的副本：导出时照样能改这个工程，互不影响 */
function shadow(id, k = 'out') { const s = id + ':' + k; skeleton(s); fs.copyFileSync(W(id, 'sil.json'), W(s, 'sil.json')); return s; }
const W = (id, ...a) => path.join(dirOf(id), 'work', ...a);
const load = (id) => { const p = SR.pull(id, rj(path.join(dirOf(id), 'project.json'))); if (p?.plan) p.plan.wides ||= []; if (p?.cfg && !p.cfg.who) p.cfg.ip = 'none'; return p; }; // 合集里的工程顺手跟上共用的设置
const save = (id, p) => wj(path.join(dirOf(id), 'project.json'), p);
const silOf = (id) => rj(W(id, 'sil.json'), []);

// ---------------- 后台任务 ----------------
const jobs = new Map(); let jobN = 0;
function job(id, title, fn, opt = {}) {
  const busy = busyOf(id);
  if (busy) throw new Error(`这个工程正在“${busy.title}”，等它完成再来`);
  const j = { n: ++jobN, pid: id, title, name: opt.name || '', at: Date.now(), step: '准备', pct: 0, log: [], done: false, err: null, result: null, kids: new Set(), stop: false, plan: null, k: 0, kAt: Date.now() };
  jobs.set(j.n, j);
  const api = {
    step(s, pct = 0) { if (j.stop) throw new Error('已取消'); if (j.keys) { const k = j.keys.findIndex((x, n) => n >= j.k && s.includes(x)); if (k > j.k) { j.k = k; j.kAt = Date.now(); } } j.step = s; j.pct = pct; j.log.push('· ' + s); },
    tick(s, pct) { if (j.stop) throw new Error('已取消'); j.step = s; j.pct = pct; }, // 只刷新进度，不记日志
    log(s) { j.log.push(s); },
    plan(a) { j.plan = a; j.k = 0; j.kAt = Date.now(); }, next() { j.k++; j.kAt = Date.now(); }, stopped: () => j.stop, at: Date.now(), // plan：每一步大概几秒，用来算还剩多久
    /** 按步骤名字算还剩多久：[[步骤名里的词, 大概几秒], …]，中间跳过几步也不要紧 */
    flow(L) { api.plan(L.map((x) => x[1])); j.keys = L.map((x) => x[0]); },
    run(cmd, args, o = {}) {
      return new Promise((res, rej) => {
        if (j.stop) return rej(new Error('已取消'));
        const c = spawn(cmd, args, { cwd: o.cwd, env: { ...process.env, PYTHONIOENCODING: 'utf-8', ...o.env }, windowsHide: true, windowsVerbatimArguments: o.verbatim });
        j.kids.add(c); let tail = '', out = '';
        const on = (b) => { const s = b.toString('utf8'); tail = (tail + s).slice(-6000); if (o.keep) out += s; if (o.on) o.on(s, j); };
        c.stdout.on('data', on); c.stderr.on('data', on);
        c.on('error', (e) => { j.kids.delete(c); rej(new Error(`${path.basename(cmd)} 启动失败：${e.message}`)); });
        c.on('close', (code) => { j.kids.delete(c); if (j.stop) return rej(new Error('已取消')); if (code && !o.ok?.includes(code)) { j.log.push(tail.slice(-1500)); return rej(new Error(`${j.step}失败：` + tail.trim().split('\n').slice(-6).join('\n'))); } res(out); });
      });
    },
    ff: async (args, dur, keep) => { // 显卡编码不行就换处理器再来一次
      const nv = args.includes('h264_nvenc'); try { return await api.ff1(nv && /nvenc/.test(process.env.KB_FAIL) ? args.map((a) => (a === '-cq' ? '-坏' : a)) : args, dur, keep); } catch (e) { if (!nv || j.stop) throw e; }
      const r = await api.ff1(softEnc(args), dur, keep); NV = false; api.log('显卡编码没成功，这次打开软件期间改用处理器'); return r;
    },
    ff1: (args, dur, keep) => api.run(FF, ['-hide_banner', '-y', ...args], { keep, on: (s) => { const m = [...s.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop(); if (m && dur) j.pct = Math.min(99, ((+m[1] * 3600 + +m[2] * 60 + +m[3]) / dur) * 100); } }),
    py: (f, ...a) => api.run(PY[0], [...PY.slice(1), path.join(ENGINE, 'py', f), ...a], { keep: true, on: (s) => j.log.push(s.trim()) }),
  };
  fn(api, j).then((r) => { j.result = r ?? true; j.pct = 100; }).catch((e) => { j.err = e.message; console.error(e); }).finally(() => { j.done = true; if (opt.name && !j.stop) host('notify', { title: j.err ? `${title}没成功` : `${title}好了`, body: j.name }).catch(() => {}); });
  return j.n;
}
/** 还剩多久、总进度：这一步按实际进度推算，后面几步按计划 */
function left(j) {
  if (!j.plan || j.done) return {}; const el = (Date.now() - j.kAt) / 1000, now = j.plan[j.k] || 0, f = j.pct / 100, cur = f > 0.08 ? (el / f) * (1 - f) : Math.max(1, now - el), rest = cur + j.plan.slice(j.k + 1).reduce((a, x) => a + x, 0), gone = (Date.now() - j.at) / 1000;
  return { left: Math.round(rest), all: Math.min(99, (gone / (gone + rest)) * 100) };
}
const kill = (j) => { j.stop = true; for (const c of j.kids) spawnSync('taskkill', ['/pid', String(c.pid), '/t', '/f'], { windowsHide: true }); };

/** 不进任务列表的小活也用同一套跑程序的方法 */
const mini = () => ({ run: (cmd, args, o = {}) => new Promise((ok, no) => { const c = spawn(cmd, args, { cwd: o.cwd, env: { ...process.env, ...o.env }, windowsHide: true }); let t = ''; const on = (b) => { t += b; o.on?.(String(b)); }; c.stdout.on('data', on); c.stderr.on('data', on); c.on('error', no); c.on('close', (k) => (k && !o.ok?.includes(k) ? no(new Error(t.slice(-500))) : ok(t))); }) });

const probe = (f) => {
  const r = spawnSync(FP, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate:format=duration', '-of', 'json', f], { encoding: 'utf8', windowsHide: true });
  const j = JSON.parse(r.stdout || '{}'), v = (j.streams || []).find((s) => s.codec_type === 'video');
  if (!v) throw new Error('这个文件里没有视频画面：' + f);
  const q = (s) => { const [a, b] = s.split('/'); return +a / (+b || 1); };
  return { w: v.width, h: v.height, codec: v.codec_name, fps: q(v.r_frame_rate), avg: q(v.avg_frame_rate), dur: +j.format.duration, audio: j.streams.some((s) => s.codec_type === 'audio') };
};
const VENC = (cq) => (gpu() ? ['-c:v', 'h264_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', String(cq), '-b:v', '0'] : ['-c:v', 'libx264', '-preset', 'fast', '-crf', String(cq)]);
const PIX = ['-pix_fmt', 'yuv420p'];
/** 把显卡编码的参数换成处理器编码的 */
function softEnc(a) { const o = []; for (let i = 0; i < a.length; i++) { const [x, y] = [a[i], a[i + 1]]; if (x === 'h264_nvenc') o.push('libx264'); else if (x === '-rc' || (x === '-b:v' && y === '0')) i++; else if (x === '-preset' && /^p\d$/.test(y)) { o.push(x, 'fast'); i++; } else o.push(x === '-cq' ? '-crf' : x); } return o; }

// ---------------- 新建工程 ----------------
/** 分析原片：统一成 30 帧、预览小样、静音、波形、响度、画面布局、放大候选 */
async function analyse(api, id, p) {
  const v = probe(p.video);
  if (!v.audio) throw new Error('这条视频没有声音，没法按口播剪');
  p.vinfo = { w: v.w, h: v.h, fps: v.fps, dur: v.dur };
  if (Math.abs(v.fps - 30) > 0.01 || Math.abs(v.avg - 30) > 0.03) {
    api.step(`原片是 ${v.avg.toFixed(2)} 帧，先转成恒定 30 帧`);
    let n = 1; do p.base = W(id, n > 1 ? `src30-${n}.mp4` : 'src30.mp4'); while (fs.existsSync(p.base) && ++n); // 旧的可能还有剪映草稿在用，不覆盖
    await api.ff(['-i', p.video, '-map', '0:v:0', '-map', '0:a:0', '-fps_mode', 'cfr', '-r', '30', ...VENC(17), ...PIX, '-g', '30', '-c:a', 'aac', '-b:a', '192k', p.base], v.dur);
    p.vinfo.dur = probe(p.base).dur;
  } else p.base = p.video;
  p.fps = 30; p.dur = p.vinfo.dur;
  await measure(api, id, p);
  api.step('识别画面布局（PPT 界面 / 全屏 / 录屏）');
  wj(path.join(dirOf(id), 'config.json'), { video: p.base, theme: p.cfg.theme || null });
  await api.py('layout.py', dirOf(id));
  p.layout = rj(W(id, 'layout.json'));
  p.cfg.theme ||= rj(path.join(dirOf(id), 'config.json')).theme;
  api.step('看看画面里是不是自带字幕');
  await api.py('burn.py', dirOf(id)); const b = rj(W(id, 'burn.json'), {});
  p.burn = b.found ? { box: b.box, spans: b.spans, src: p.base, mode: null } : null; if (p.burn) await burnShot(api, id, p);
  await followJob(api, id, p);
}
const PROXY = (id) => [...VENC(26), ...PIX, '-g', '15', '-bf', '0', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', W(id, 'proxy.mp4')];
const makeProxy = (api, id, p) => api.ff(['-i', p.base, '-map', '0:v:0', '-map', '0:a:0', '-vf', "scale='min(1280,iw)':-2", ...PROXY(id)], p.dur);
async function measure(api, id, p) {
  api.step('做预览小样，同时找停顿、量响度');
  const sj = silence(api, id, p); sj.catch(() => {});
  await makeProxy(api, id, p);
  await sj;
  const raw = spawnSync(FF, ['-v', 'error', '-i', W(id, 'proxy.mp4'), '-vn', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 30, windowsHide: true }).stdout;
  const a = new Int16Array(raw.buffer, raw.byteOffset, raw.length >> 1), n = Math.ceil(a.length / 160), pk = new Uint8Array(n); // 每秒 50 格
  for (let i = 0; i < n; i++) { let m = 0; for (let k = i * 160; k < Math.min(a.length, i * 160 + 160); k++) m = Math.max(m, Math.abs(a[k])); pk[i] = Math.min(255, m / 128); }
  fs.writeFileSync(W(id, 'peaks.bin'), pk);
}
async function silence(api, id, p) {
  const C = p.cut, log = await api.ff(['-i', p.base, '-vn', '-af', `silencedetect=noise=${C.silence_db}dB:d=${C.silence_min},ebur128=framelog=quiet`, '-f', 'null', '-'], p.dur, true);
  const sil = []; let cur = null;
  for (const m of log.matchAll(/silence_(start|end): (-?[\d.]+)/g)) { if (m[1] === 'start') cur = Math.max(0, +m[2]); else if (cur !== null) { sil.push([cur, +m[2]]); cur = null; } }
  if (cur !== null) sil.push([cur, p.dur]);
  wj(W(id, 'sil.json'), sil);
  const I = [...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
  p.lufs = I ? +I[1] : -20; p.silKey = `${C.silence_db}/${C.silence_min}`;
}
// ---------------- 画面自带的字幕 ----------------
async function burnShot(api, id, p) { const s = p.burn.spans.slice().sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]; await api.ff(['-ss', String(s ? Math.min(p.dur - 0.5, s[0] + Math.min(2, (s[1] - s[0]) / 2)) : p.dur / 2), '-i', p.burn.src, '-frames:v', '1', '-q:v', '3', '-update', '1', W(id, 'burn.jpg')]); }
/** 把自带字幕那一块糊掉，另存一条底片；预览、导出、剪映草稿都用它 */
async function blurBase(api, id, p) {
  const { box: [x, y, w, h], spans, src } = p.burn, out = W(id, 'blur.mp4'), tmp = W(id, 'blur-tmp.mp4'), f = W(id, 'blur.filter');
  const on = spans.length ? spans.map(([a, b]) => `between(t,${a},${b})`).join('+') : '1', r = Math.max(6, Math.round(h / 3));
  fs.writeFileSync(f, `[0:v]split[a][b];[b]crop=${w}:${h}:${x}:${y},gblur=sigma=${r}:steps=3[c];[a][c]overlay=${x}:${y}:enable='${on}',format=yuv420p,split[o][q];[q]scale='min(1280,iw)':-2[s]`);
  api.step('模糊原来的字幕');
  await api.ff(['-i', src, '-/filter_complex', f, '-map', '[o]', '-map', '0:a:0', ...VENC(17), '-g', '30', '-c:a', 'copy', tmp, '-map', '[s]', '-map', '0:a:0', ...PROXY(id)], p.dur);
  fs.renameSync(tmp, out); p.base = out;
}
/** 换处理办法。返回改好的工程，已保存 */
async function setBurn(api, id, o) {
  const p = o.p, B = p.burn, base = p.base;
  if (o.mode === 'swap') return swapVideo(api, id, p, o.video);
  if (!B) p.burn = { box: o.box, spans: [], src: p.base, mode: null }; else if (o.box) { if (String(o.box) !== String(B.box)) B.hand = true; B.box = o.box; }
  const b = p.burn; if (!B || o.box) await burnShot(api, id, p);
  if (b.crops) { p.layout.segments.forEach((s, n) => { if (b.crops[n]) s.crop = b.crops[n]; }); delete b.crops; }
  if (o.mode === 'blur') await blurBase(api, id, p);
  else { p.base = b.src; if (base !== p.base) { api.step('恢复原来的画面'); await makeProxy(api, id, p); } }
  if (o.mode === 'keep') { // 裁剪把原字幕切掉的段落，放开到能看见
    const [, y, , h] = b.box; b.crops = p.layout.segments.map((s) => (s.crop[1] <= y && s.crop[1] + s.crop[3] >= y + h ? null : s.crop)); if (!b.crops.some(Boolean)) delete b.crops;
    p.layout.segments.forEach((s) => { if (!(s.crop[1] <= y && s.crop[1] + s.crop[3] >= y + h)) s.crop = [0, 0, p.vinfo.w & ~1, p.vinfo.h & ~1]; });
  }
  b.mode = o.mode; if (o.mode) p.cfg.captions = o.mode !== 'keep'; save(id, p); return {};
}
/** 换成另一条同一次录制的视频（一般是没有字幕的原片），按声音对齐后把剪辑全部挪过去 */
async function swapVideo(api, id, p, video) {
  if (!fs.existsSync(video)) throw new Error('找不到这个视频：' + video); if (!probe(video).audio) throw new Error('这条视频没有声音，没法对齐');
  api.step('按声音对齐'); const r = JSON.parse((await api.py('align.py', p.burn?.src || p.base, video)).trim().split('\n').pop()); if (!r.ok) throw new Error(r.why);
  const keep = ['proxy.mp4', 'peaks.bin', 'sil.json', 'layout.json', 'follow.json', 'sides.json', 'burn.json', 'burn.jpg'].filter((f) => fs.existsSync(W(id, f))), bak = W(id, 'bak'), old = p.layout.out; fs.mkdirSync(bak, { recursive: true }); for (const f of keep) fs.copyFileSync(W(id, f), path.join(bak, f));
  try {
    p.video = video; await analyse(api, id, p);
    const mv = (t) => r3(Math.min(p.dur, Math.max(0, t + r.offset)));
    p.sentences = p.sentences.filter((x) => x.e + r.offset > 0.1 && x.s + r.offset < p.dur - 0.1); for (const x of p.sentences) for (const k of ['s', 'e', 'cs', 'ce']) if (x[k] !== undefined) x[k] = mv(x[k]);
    p.ops = (p.ops || []).map((x) => ({ ...x, a: mv(x.a), b: mv(x.b) })).filter((x) => x.b > x.a);
    if (r.offset > 0.1) p.ops.push({ a: 0, b: r3(Math.min(r.offset, (p.sentences[0]?.s ?? r.offset) - 0.1)), keep: false }); // 新原片前面多出来的
    for (const z of p.plan.zooms.flatMap((z) => [z, ...(z.path || [])])) { z.x = Math.round((z.x * p.layout.out.w) / old.w); z.y = Math.round((z.y * p.layout.out.h) / old.h); }
    p.cfg.captions = true; save(id, p); return { offset: r.offset };
  } catch (e) { for (const f of keep) fs.copyFileSync(path.join(bak, f), W(id, f)); throw e; } finally { fs.rmSync(bak, { recursive: true, force: true }); }
}
async function followJob(api, id, p) {
  api.step('找录屏里有变化的地方（放大镜头候选）');
  wj(W(id, 'layout.json'), p.layout); wj(path.join(dirOf(id), 'config.json'), { video: p.base });
  await api.py('follow_src.py', dirOf(id));
}
/** 没有字幕时按声音分段，每段一条，只剪停顿 */
function speechParts(sil, dur) {
  const out = []; let t = 0;
  for (const [a, b] of [...sil, [dur, dur]]) { if (a - t > 0.25) out.push([t, a]); t = b; }
  return out.map(([s, e], n) => ({ i: n + 1, s: r3(s + 0.06), e: r3(Math.max(s + 0.2, e - 0.1)), raw: `（第 ${n + 1} 段声音）`, noText: true, hide: true }));
}
// ---------------- 让视频有文字：读画面、听声音、SRT、剪映 ----------------
const can = (k) => !IN.lack([k]).length;
async function listen(api, id, p, k, box) {
  const t = k === 'ocr' ? '读画面上的字幕' : '本地识别，听声音出文字'; api.step(t);
  await api.run(path.join(RUNTIME, 'python/python.exe'), [path.join(ENGINE, 'py', k + '.py'), dirOf(id), path.join(RUNTIME, k), p.burn?.src || p.base, ...(box ? [box.join(',')] : [])], { on: (s, j) => { const m = [...s.matchAll(/PROGRESS (\d+) (.*)/g)].pop(); if (m) { j.pct = Math.min(99, +m[1]); j.step = `${t}　${m[2].split('　')[1] || ''}`; } } });
  return rj(W(id, k + '.json'));
}
/** 换上文字，重新自动剪。o.use：ocr 读画面（装了 asr 会用声音补漏）、asr 听声音、srt、draft（o.caps） */
async function giveWords(api, id, p, tpl, o) {
  let L, box = o.box || p.burn?.box; if (o.use === 'ocr' && !box) throw new Error('先把画面上的字幕框出来');
  if (o.use === 'srt') L = parseSrt(fs.readFileSync(o.srt, 'utf8')); else if (o.use === 'draft') L = o.caps;
  else {
    const A = o.use === 'ocr' ? await listen(api, id, p, 'ocr', box) : null; if (A && !A.rows.length) throw new Error('这一块没读出字。可以自己把字幕框出来，或者换个办法');
    L = joinWords(A?.rows, can('asr') ? (await listen(api, id, p, 'asr')).rows : null); if (A && !o.box && !p.burn.hand) box = A.box; // 读字时会量到最宽的那句，模糊就能盖全
  }
  if (!L.length) throw new Error(o.use === 'srt' ? '字幕是空的，或者格式不是 SRT' : '没找到说话的内容'); delete p.ask;
  p.sentences = L.map(({ s, e, raw, chk }, n) => ({ i: n + 1, s: r3(s), e: r3(e), raw, ...(chk ? { chk } : {}) }));
  api.step('自动剪好'); applyTemplate(id, p, tpl, { clean: true }); p.ops = structuredClone(p.ops0 || []); applyTemplate(id, p, tpl, { plan: true }); p.cfg.captions = true;
  if (box && (!p.burn || burnShown(p))) await hideBurn(api, id, p, box); if (o.box) p.burn.hand = true;
}
/** 每一步大概几秒（按视频长度估），给进度条用 */
const flowOf = (dur, k) => [['转成', 0.034], ['预览小样', 0.024], ['画面布局', 0.02], ['自带字幕', 0.02], ['有变化', 0.01], ['读画面', 0.075], ['本地识别', 0.02], ['模糊', 0.048], ['生成预览', 0.003]].filter(([n]) => k.includes(n)).map(([n, v]) => [n, Math.max(1, v * dur * (NV ? 1 : 1.6))]);
/** 画面里原来的字幕默认糊掉，换成软件的，进去以后能改 */
async function hideBurn(api, id, p, box = p.burn.box) { if (p.burn?.mode === 'blur' && String(box) === String(p.burn.box)) return; const hand = p.burn?.hand; await setBurn(api, id, { p, mode: 'blur', ...(String(box) === String(p.burn?.box) ? {} : { box }) }); if (!hand && p.burn) delete p.burn.hand; }
/** 剪映草稿里的字幕 → 原片时间 */
function capsOf(S) {
  const at = (t) => S.clips.find((x) => t >= x.o - 1e-3 && t < x.o + x.d + 1e-3), sp = (c) => (Math.abs(c.speed - 1) < 1e-3 ? 1 : c.len / c.d), src = (t) => { const c = at(t); return c ? c.a + (t - c.o) * sp(c) : null; }; // sp：变过速的片段，草稿里 1 秒是原片几秒
  return S.caps.map((c) => { const s = src(c.s) ?? src(c.s + 0.1), e = src(c.e - 0.02); return s === null ? null : { s, e: e !== null && e > s ? e : s + (c.e - c.s) * sp(at(c.s) || at(c.s + 0.1)), raw: c.raw }; }).filter(Boolean);
}
function skeleton(id) {
  const P = path.join(dirOf(id), 'proj');
  for (const d of ['assets/fonts', 'assets/sfx', 'compositions']) fs.mkdirSync(path.join(P, d), { recursive: true });
  fs.mkdirSync(W(id), { recursive: true });
  if (E.font) fs.copyFileSync(E.font, path.join(P, 'assets/fonts/NotoSansSC.ttf'));
  fs.writeFileSync(path.join(P, 'hyperframes.json'), JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json', paths: { blocks: 'compositions', assets: 'assets' }, media: { autoProxy: true }, authoringSkill: 'hyperframes' }, null, 2));
  fs.writeFileSync(path.join(P, 'meta.json'), JSON.stringify({ id, name: id }, null, 2));
}
const tplOf = (name) => rj(tplFile(name) || tplFile('讲课教程（默认）'));
function blank(name, video, tpl, tplName) {
  const c = tpl.cfg || {};
  return { v: 1, name, video, base: video, fps: 30, dur: 0, sentences: [], ops: [], cut: { ...tpl.cut }, clean: tpl.clean, template: tplName,
    cfg: { title: name, kicker: c.kicker || '', tags: c.tags || [], org: c.org || '', tag: c.tag || '', hook: { from: null, to: null, lead: c.hookLead || '' }, outro: { title: '本课要点', points: [], task: '', end: '', ...(c.outro || {}) }, ip: c.ip || 'catboy', ...(WHO.def() ? { who: WHO.def() } : {}), music: c.music ?? null, theme: c.theme || null, ...(c.sfx ? { sfx: structuredClone(c.sfx) } : {}), highlight: [], screen_crop_bottom: 0, style: { ...tpl.style }, ...(c.speed > 1 ? { speed: c.speed } : {}) },
    plan: { chapters: [], cards: [], pops: [], bubbles: [], acts: [], zooms: [], wides: [] } };
}
function newId(name) { let id = safe(name), n = 2; while (fs.existsSync(dirOf(id))) id = `${safe(name)}-${n++}`; skeleton(id); return id; }

/** 用户记下的错字，加到替换表后面 */
const withWords = (L = []) => [...L, ...(settings.words || []).filter(([a]) => !L.some((x) => x[0] === a))];
/** 按模板自动剪：删句 + 编排。keep=true 时不动手改过的删改 */
function applyTemplate(id, p, tpl, what = { clean: true, plan: true }) {
  p.clean = { ...tpl.clean, replace: withWords(tpl.clean.replace) };
  if (what.clean) {
    p.sentences.forEach((x) => { delete x.del; delete x.why; delete x.mark; }); p.ops = [];
    for (const [i, h] of autoClean(p.sentences.filter((x) => !x.noText), tpl.clean)) { const x = p.sentences.find((y) => y.i === i); x.why = h.why; if (h.sure) x.del = true; else x.mark = true; }
    for (const x of p.sentences) if (x.chk && !x.del) { x.mark = true; x.why = x.chk; }
  }
  if (what.plan) {
    const e = edl(p, silOf(id));
    const a = autoPlan(p, e.caps, e.duration, tpl, followToOut(rj(W(id, 'follow.json'), []), e.segs));
    p.plan = a.plan; p.cfg.hook = { ...p.cfg.hook, from: a.hook?.from ?? null, to: a.hook?.to ?? null };
    p.cfg.outro.points = a.points; p.cfg.highlight = a.highlight;
    if (tpl.pack?.face) { const { l, r } = rj(W(id, 'sides.json'), { l: 0, r: 0 }); if (r > l * 1.4) p.cfg.style.flip = true; else delete p.cfg.style.flip; } // 真人出镜：人坐在右边，字卡就放左边
  }
}

// ---------------- 生成预览工程 / 导出 ----------------
const MUSIC = { 内置: ['轻快课堂', 'seed'], tech: ['电子科技', 'tech-'], calm: ['安静钢琴', 'calm-'], drive: ['激励推进', 'drive-'] }; // 名字、music 文件夹里的文件名开头
const packFiles = (k) => fs.readdirSync(path.join(APP, 'music')).filter((f) => f.startsWith(MUSIC[k][1])).sort().map((f) => path.join(APP, 'music', f));
const musicFiles = (m) => (!m ? [] : typeof m === 'string' && MUSIC[m] ? packFiles(m) : [m].flat());
const sfxPath = (id, f) => (id && f.startsWith('my-') ? path.join(dirOf(id.split(':')[0]), '音效', f + '.mp3') : path.join(ENGINE, 'sfx', f + '.mp3'));
/** 把这个样式、这套音效用到的字体和声音放进画面工程（只拷缺的） */
async function assets(id, p) {
  const A = path.join(dirOf(id), 'proj/assets'), put = (from, to) => { try { const a = fs.statSync(from), b = fs.statSync(to, { throwIfNoEntry: false }); if (!b || b.size !== a.size || a.mtimeMs > b.mtimeMs) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); } } catch {} };
  for (const [, f] of (await loadSkin(p.cfg.skin)).fonts || []) put(path.join(ENGINE, 'fonts', f), path.join(A, 'fonts', f));
  for (const f of SX.sfxFiles(p.cfg.sfx)) put(sfxPath(id, f), path.join(A, 'sfx', f + '.mp3'));
  const who = WHO.find(id, p.cfg.who); if (who) for (const q of Object.values(who.poses)) put(path.join(who.dir, q.f), path.join(A, 'ip', q.f)); return who && { shape: who.shape, poses: who.poses };
}
async function writeEngine(id, p) {
  const who = await assets(id, p);
  const eng = toEngine(p, silOf(id)), d = dirOf(id), files = musicFiles(p.cfg.music);
  if (!eng.captions.length && !eng.segments.segments.length) throw new Error('所有句子都删光了，没有东西可剪');
  wj(path.join(d, 'config.json'), { ...eng.config, music: files.length ? files : null, who: who || undefined });
  wj(W(id, 'captions.json'), eng.captions); wj(W(id, 'segments.json'), eng.segments); wj(W(id, 'plan.json'), eng.plan); wj(W(id, 'layout.json'), p.layout);
  const r = spawnSync(process.execPath, [path.join(ENGINE, 'gen/gen.mjs'), d], { encoding: 'utf8', windowsHide: true });
  if (r.status) throw new Error('生成画面失败：' + (r.stderr || r.stdout).trim().split('\n').slice(0, 8).join('\n'));
  const T = rj(W(id, 'timing.json')); T.hash = Object.fromEntries(T.comps.map((k) => [k, createHash('md5').update(fs.readFileSync(path.join(d, 'proj/compositions', k + '.html'))).digest('hex')]));
  return { eng, T };
}
const bgmKey = (id, T) => JSON.stringify([T.INTRO, T.MAIN, T.TOTAL, T.hookDur, (rj(path.join(dirOf(id), 'config.json')).music || []).map((f) => [f, fs.statSync(f, { throwIfNoEntry: false })?.size])]); // 带上大小：自带配乐换过、名字没变时，老工程也会重拼
async function ensureBgm(api, id, T) {
  const cfg = rj(path.join(dirOf(id), 'config.json')), out = path.join(dirOf(id), 'proj/assets/bgm.m4a'), kf = W(id, 'bgm.key'), k = bgmKey(id, T);
  if (!cfg.music) return null;
  if (!fs.existsSync(out) || !fs.existsSync(kf) || fs.readFileSync(kf, 'utf8') !== k) {
    const no = cfg.music.filter((f) => !fs.existsSync(f)); if (no.length) throw new Error('找不到音乐文件：' + no[0]);
    api.step('拼配乐'); await api.py('bgm.py', dirOf(id)); fs.writeFileSync(kf, k);
  }
  return out;
}
const hyper = (api, cwd, args) => {
  return api.run(process.execPath, [HFBIN, ...args], { cwd, env: HFENV, on: (s, j) => { const m = [...s.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].pop(); if (m) j.pct = Math.min(99, +m[1]); } });
};
async function cutMain(api, id, eng, range) { // range：[起, 止] 正片秒数，只切这一段（试看）；整条切过且没变就直接用
  const key = JSON.stringify([2, eng.segments, rj(W(id, 'layout.json')), eng.config.screen_crop_bottom, eng.config.theme?.paper, eng.config.video, fs.statSync(eng.config.video).size, fs.statSync(eng.config.video).mtimeMs]), f = W(id, 'cut.key'), out = path.join(dirOf(id), 'proj/assets/main.mp4');
  if (fs.existsSync(out) && fs.existsSync(f) && fs.readFileSync(f, 'utf8') === key) return { file: out, off: 0, key };
  api.step(range ? '切这一段正片' : '按剪辑表切正片'); if (!range) fs.rmSync(f, { force: true });
  const o = await api.py('cut.py', dirOf(id), ...(range || []).map(String));
  if (!o.includes('✓')) throw new Error('切片帧数和剪辑表对不上，字幕会错位：' + o.trim().split('\n').pop());
  if (range) return { file: path.join(dirOf(id), 'proj/assets/part.mp4'), off: Math.floor(range[0] * 30 + 0.001) / 30, key };
  fs.writeFileSync(f, key); return { file: out, off: 0, key };
}
/** 试看只需要正片的哪一段（片头会播正片里的一句，也要算上） */
function needOf(T, a, b) {
  const L = []; if (b > T.INTRO && a < T.INTRO + T.MAIN) L.push([Math.max(0, a - T.INTRO), Math.min(T.MAIN, b - T.INTRO)]); if (a < T.INTRO && T.hookDur) L.push([T.hookSrc, T.hookSrc + T.hookDur]);
  return L.length ? [Math.max(0, Math.min(...L.map((x) => x[0]))), Math.min(T.MAIN, Math.max(...L.map((x) => x[1])))] : [0, Math.min(1, T.MAIN)];
}
const cutKnown = (id, eng) => { const f = W(id, 'cut.key'); return fs.existsSync(f) && fs.existsSync(path.join(dirOf(id), 'proj/assets/main.mp4')) && fs.readFileSync(f, 'utf8').includes(JSON.stringify(eng.segments)); };
// 这台电脑的实际速度：每次导出后记下来，下次用来估时间
const spd = () => { const h = settings.speed?.hi || 45; return { cut: 0.06, bgm: 0.025, fast2: 0.08, hi: h, small: h, fast: h * 1.4, ...(settings.speed || {}) }; }, learn = (k, v) => { if (v > 0 && isFinite(v)) setting({ speed: { ...(settings.speed || {}), [k]: r3(settings.speed?.[k] ? settings.speed[k] * 0.4 + v * 0.6 : v) } }); };
const speedOf = (p) => +p.cfg.speed || 1;
/** 成片加速：画面、声音一起快，还是 30 帧 */
async function speedUp(api, from, out, sp, frames, q) {
  api.step(`加速到 ${sp} 倍`); const n = Math.round(frames / sp);
  await api.ff(['-i', from, '-filter_complex', `[0:v]setpts=PTS/${sp},fps=30,tpad=stop=5:stop_mode=clone[v];[0:a]atempo=${sp},apad=whole_dur=${n / 30},atrim=0:${n / 30}[a]`, '-map', '[v]', '-map', '[a]', '-frames:v', String(n), ...VENC(gpu() ? q.cq : q.crf), ...PIX, '-bf', '0', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], n / 30); return n / 30;
}
function estimate(id, q = 'hi') {
  const p = load(id), e = toEngine(p, silOf(id)), sid = id + ':out', T = rj(W(id, 'timing.json')), s = spd(), cut = fs.existsSync(dirOf(sid)) && cutKnown(sid, e) ? 0 : p.dur * s.cut;
  return { sec: Math.round(cut + (p.cfg.music ? T.TOTAL * s.bgm : 0) + (T.TOTAL * 30) / s[q] + (speedOf(p) === 1 ? 0 : T.TOTAL * s.fast2) + 4), known: !!settings.speed?.[q], again: cut === 0 };
}
async function exportVideo(api, id, o) {
  const p = load(id), sp = speedOf(p), sid = shadow(id), { eng, T } = await writeEngine(sid, p), part = o.start !== undefined, qn = RD.QUALITY[o.q] ? o.q : 'hi', q = RD.QUALITY[qn], s = spd();
  const a = part ? Math.round(o.start * 30) : 0, b = part ? Math.min(Math.round(T.TOTAL * 30), Math.round(o.end * 30)) : Math.round(T.TOTAL * 30), sec = (b - a) / 30;
  const known = cutKnown(sid, eng), plan = [known ? 0 : part ? 2 : p.dur * s.cut, p.cfg.music ? T.TOTAL * s.bgm : 0, (b - a) / s[qn], 3, ...(sp === 1 ? [] : [sec * s.fast2])]; api.plan(plan);
  const last = part ? W(id, '试看.mp4') : path.join(dirOf(id), safe(p.name) + '-精剪' + (qn === 'fast' ? '-样片' : '') + '.mp4'), out = sp === 1 ? last : W(sid, '原速.mp4');
  let t0 = Date.now(); const main = await cutMain(api, sid, eng, part ? needOf(T, o.start, o.end) : null); if (!part && !known) learn('cut', (Date.now() - t0) / 1000 / p.dur);
  api.next(); await ensureBgm(api, sid, T); api.next();
  const nv = gpu(), proj = path.join(dirOf(sid), 'proj'), dir = W(sid, 'draw'); let drew = null;
  try {
    if (process.env.KB_OLD_RENDER) throw new Error('指定用旧方法');
    api.step(part ? '渲染试看片段' : `画每一帧（${Math.round(sec)} 秒的片子）`); fs.mkdirSync(dir, { recursive: true });
    const v = await RD.packets(api, FP, main.file), chunks = RD.chunksOf(T, eng.segments.segments, a, b), src = RD.srcOf(T, eng.segments.segments, chunks); t0 = Date.now();
    drew = await RD.drawVideo(api, { dir, proj, q, nv, cpu: !nv, ff: FF, chunks, src, salt: createHash('md5').update(main.key.replace(JSON.stringify(eng.segments), '')).digest('hex') + VER, video: { file: main.file, w: v.w, h: v.h, pk: v.pk, start: T.INTRO + main.off, n: v.pk.length },
      tick: (x, y) => { if (y) api.tick(y < b - a ? `画每一帧（${y} 帧要重画，其余没变直接用）` : part ? '渲染试看片段' : `画每一帧（${Math.round(sec)} 秒的片子）`, Math.min(99, (x / y) * 100)); } });
    if (!part && drew.drawn > 900) learn(qn, drew.drawn / ((Date.now() - t0) / 1000));
    api.next(); api.step('合成声音');
    const au = RD.audioArgs({ T, main: main.file, off: main.off, bgm: p.cfg.music ? path.join(proj, 'assets/bgm.m4a') : null, sfx: T.sfx.map(([t, f, ...r]) => [t, path.join(proj, 'assets/sfx', f + '.mp3'), ...r]), from: a / 30, to: b / 30 }), gf = path.join(dir, 'audio.filter'); fs.writeFileSync(gf, au.graph);
    await api.ff([...au.inp, '-/filter_complex', gf, '-map', '[a]', '-c:a', 'aac', '-b:a', '192k', path.join(dir, 'audio.m4a')], sec);
    await api.ff(['-r', '30', '-f', 'h264', '-i', drew.file, '-i', path.join(dir, 'audio.m4a'), '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', out]); fs.rmSync(drew.file, { force: true });
    if (!part) RD.trimBlocks(dir);
  } catch (e) { // 几种画法都不行：装了备用渲染组件就用它
    if (api.stopped()) throw e; if (!HFBIN) throw new Error(`画面没画出来：${e.message}。可以关掉别的占内存的软件再试，或者在“设置”里装上备用渲染组件`); api.log('自己画没成功，换备用渲染组件：' + e.message); if (main.off || main.file.endsWith('part.mp4')) await cutMain(api, sid, eng);
    api.step('用备用组件渲染（慢一些）');
    await hyper(api, proj, ['render', '-w', String(Math.min(8, Math.max(1, os.cpus().length - 2))), ...(part ? ['--start', String(r3(o.start)), '--end', String(r3(b / 30))] : []), ...(nv ? ['--gpu', '--browser-gpu'] : ['--no-browser-gpu']), ...(qn === 'hi' ? [] : ['-q', 'draft']), '-o', out]);
  }
  let want = sec; if (sp !== 1) { api.next(); want = await speedUp(api, out, last, sp, b - a, q); fs.rmSync(out, { force: true }); }
  api.step('检查成片');
  const v = probe(last); if (Math.abs(v.dur - want) > 0.5) throw new Error(`成片 ${v.dur.toFixed(1)} 秒，应该是 ${want.toFixed(1)} 秒`);
  return { file: last, dur: v.dur, size: fs.statSync(last).size, took: Math.round((Date.now() - api.at) / 1000), drawn: drew?.drawn, total: drew?.total };
}

async function exportDraft(api, id, o) {
  const p = load(id), sid = shadow(id), { eng, T } = await writeEngine(sid, p), root = o.root || DR.draftRoot();
  if (!root) throw new Error('没找到剪映草稿文件夹，先在剪映里打开一次，或手动填路径');
  let name = safe(o.name || p.name + '-剪映'); { let n = 2; const b = name; while (fs.existsSync(path.join(root, name))) name = `${b}-${n++}`; } // 不覆盖已有草稿
  const bgm = await ensureBgm(api, sid, T);
  api.step('画底图'); // 从真实画面截图、量文字位置，哪套样式都和预览一致
  const points = (eng.config.outro.points?.length ? eng.config.outro.points.slice(0, 4) : eng.plan.chapters.slice(0, 4).map((c) => ['check', c.title, c.sub]));
  const { img: art, tx } = await draftArt(api, { proj: path.join(dirOf(sid), 'proj'), dir: W(sid, 'draft'), T, eng });
  // 每次导出的素材放进草稿自己的素材夹，之后再导出不会影响旧草稿
  const res = path.join(dirOf(id), '剪映素材', name); fs.mkdirSync(res, { recursive: true });
  const img = {}; for (const [k, i] of Object.entries(art)) { const f = path.join(res, k + '.png'); fs.copyFileSync(i.file, f); img[k] = { ...i, file: f }; }
  let bg = null; if (bgm) { bg = path.join(res, '配乐.m4a'); fs.copyFileSync(bgm, bg); }
  const sfxDir = path.join(res, '音效'), sfxDur = {}; fs.mkdirSync(sfxDir, { recursive: true });
  for (const f of new Set(T.sfx.map((s) => s[1]))) { const s = path.join(dirOf(sid), 'proj/assets/sfx', f + '.mp3'), t = path.join(sfxDir, f + '.mp3'); fs.copyFileSync(s, t); sfxDur[f] = +spawnSync(FP, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', t], { encoding: 'utf8', windowsHide: true }).stdout; }
  let ip = null;
  if (p.cfg.ip !== 'none' && o.ip !== false) ip = await renderIp(api, sid, T, tx.ipbox, path.join(res, '小人.mov'));
  api.step('写草稿');
  const r = DR.writeDraft({ p, eng, T, img, tx, bgm: bg, sfxDir, sfxDur, ip, points, gain: r3(Math.min(3, 10 ** ((-16 - p.lufs) / 20))), root, name });
  wj(W(id, 'draft', 'map-' + name + '.json'), { map: r.map, exp: DR.snapshotForMerge(p, eng, T), time: Date.now() });
  const now = load(id); now.lastDraft = { name, dir: r.dir, time: Date.now() }; save(id, now); // 导出期间工程可能又改过
  return { dir: r.dir, name };
}
/** 单独把小人渲染成带透明通道的 mov（剪映能直接叠）；没变就用上次的 */
async function renderIp(api, id, T, box, out) {
  const proj = path.join(dirOf(id), 'proj'), d = W(id, 'ip'), kf = path.join(d, 'key.json'), cache = path.join(d, 'ip.mov'), key = createHash('md5').update(fs.readFileSync(path.join(proj, 'compositions/ip.html')) + JSON.stringify([T.TOTAL, box, 2])).digest('hex'), old = rj(kf, {});
  if (!(old.key === key && fs.existsSync(cache))) {
    fs.rmSync(kf, { force: true }); fs.mkdirSync(d, { recursive: true }); api.step('画小人动画（带透明）');
    old.ip = await ipMovie(api, { ff: FF, proj, dir: d, box, T, out: cache, cpu: !gpu(), tick: (f) => api.tick('画小人动画（带透明）', f * 99) }); wj(kf, { key, ip: old.ip });
  }
  fs.copyFileSync(cache, out);
  return { ...old.ip, file: out };
}

/** 从剪映草稿新建：单一原片直接沿用剪辑点；多素材、变速、倒序的先按草稿拼成一条 */
async function fromDraft(api, id, p, dir, tpl) {
  const { json } = DR.readDraft(dir), S = DR.draftToSource(json), fr = (t) => Math.round(t * 30) / 30;
  if (S.simple) {
    p.video = S.clips[0].file; await analyse(api, id, p);
    const keep = S.clips.map((c) => [fr(c.a), fr(c.a + c.len)]);
    p.sentences = capsOf(S).map((c, n) => ({ i: n + 1, s: r3(c.s), e: r3(c.e), raw: c.raw }));
    if (!p.sentences.length) p.sentences = speechParts(silOf(id), p.dur);
    // 草稿里已经剪掉的，用微调固定下来
    p.ops = []; let t = 0; for (const [a, b] of keep.concat([[p.dur, p.dur]])) { if (a > t + 0.03) p.ops.push({ a: r3(t), b: r3(a), keep: false }); t = Math.max(t, b); }
    const keepOps = p.ops; if (p.sentences[0]?.noText) p.ops0 = structuredClone(keepOps); applyTemplate(id, p, tpl, { clean: true, plan: false }); p.ops = keepOps; applyTemplate(id, p, tpl, { plan: true });
  } else {
    api.step('草稿用了多个素材，先按草稿顺序拼成一条');
    const cw = Math.min(1920, S.canvas.width || 1920) & ~1, ch = Math.round((cw * (S.canvas.height || 1080)) / (S.canvas.width || 1920) / 2) * 2, d = W(id, 'parts'); fs.mkdirSync(d, { recursive: true });
    const list = [];
    for (const [n, c] of S.clips.entries()) {
      const f = path.join(d, n + '.mp4'), k = c.crop || {}, x0 = k.upper_left_x || 0, y0 = k.upper_left_y || 0, x1 = k.lower_right_x ?? 1, y1 = k.lower_right_y ?? 1;
      const vf = `${c.speed !== 1 ? `setpts=PTS/${c.speed},` : ''}crop=iw*${x1 - x0}:ih*${y1 - y0}:iw*${x0}:ih*${y0},scale=${cw}:${ch}:force_original_aspect_ratio=decrease,pad=${cw}:${ch}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30`;
      const has = !c.photo && probe(c.file).audio;
      const inp = c.photo ? ['-loop', '1', '-t', String(c.d), '-i', c.file] : ['-ss', String(c.a), '-t', String(c.len), '-i', c.file];
      await api.ff([...inp, ...(has ? [] : ['-f', 'lavfi', '-t', String(c.d), '-i', 'anullsrc=r=48000:cl=stereo']), '-map', '0:v:0', '-map', has ? '0:a:0' : '1:a:0', '-vf', vf, '-af', `${has && c.speed !== 1 ? `atempo=${Math.min(100, Math.max(0.5, c.speed))},` : ''}volume=${c.vol},apad=whole_dur=${r3(c.d)}`, '-t', String(r3(c.d)), ...VENC(17), ...PIX, '-g', '30', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', f.replace('.mp4', '.mov')]);
      list.push(`file '${f.replace('.mp4', '.mov').replace(/\\/g, '/').replace(/'/g, "'\\''")}'`); api.step(`拼接 ${n + 1}/${S.clips.length}`, ((n + 1) / S.clips.length) * 100);
    }
    fs.writeFileSync(path.join(d, 'list.txt'), list.join('\n')); p.video = W(id, '草稿拼接.mp4');
    await api.ff(['-f', 'concat', '-safe', '0', '-i', path.join(d, 'list.txt'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', p.video]);
    fs.rmSync(d, { recursive: true, force: true }); await analyse(api, id, p);
    p.sentences = S.caps.length ? S.caps.map((c, n) => ({ i: n + 1, s: r3(c.s), e: r3(c.e), raw: c.raw })) : speechParts(silOf(id), p.dur);
    applyTemplate(id, p, tpl);
  }
  p.note = S.others ? `草稿里另外 ${S.others} 个画中画、文字、音频没有导入` : '';
}
/** 工具包（口播包装工具包）做的作品目录 → 软件工程，原目录不动 */
async function fromKit(api, id, p, dir, K) {
  const c = rj(path.join(dir, 'config.json')), k = (f) => path.join(dir, 'work', f);
  p.video = c.video; if (!fs.existsSync(p.video)) throw new Error('这个作品的原片找不到了：' + p.video);
  const v = probe(p.video); p.base = p.video; p.vinfo = { w: v.w, h: v.h, fps: v.fps, dur: v.dur }; p.dur = v.dur; p.fps = 30; p.cut = { ...p.cut, ...c.cut }; p.clean = {};
  if (Math.abs(v.fps - 30) > 0.01) throw new Error('这个作品的原片不是 30 帧，请用“新建”重新导入');
  await measure(api, id, p);
  p.sentences = parseSrt(fs.readFileSync(c.srt, 'utf8'));
  for (const l of fs.existsSync(k('edits.txt')) ? fs.readFileSync(k('edits.txt'), 'utf8').split(/\r?\n/) : []) { let m; if ((m = l.trim().match(/^(\d+)\s*D$/))) { const x = p.sentences.find((y) => y.i === +m[1]); if (x) x.del = true; } else if ((m = l.trim().match(/^(\d+)\s*=(.*)$/))) { const x = p.sentences.find((y) => y.i === +m[1]); if (x) x.text = m[2].trim(); } }
  p.layout = rj(k('layout.json')); p.plan = { chapters: [], cards: [], pops: [], bubbles: [], acts: [], zooms: [], ...rj(k('plan.json')) };
  const { video, srt, cut, follow, music, ...rest } = c;
  p.cfg = { ...p.cfg, ...rest, music: music === 'musicgen' ? '内置' : music || null, highlight: c.highlight || ['AI', 'API', 'RAG', 'Prompt', 'Agent', 'Skill', 'Python', '前后端', '前端', '后端', '数据库', '大模型', '智能体', '提示词', '技能', '全栈', '多模态'] };
  p.cfg.touched = { ip: rest.ip === 'none', music: !!p.cfg.music && music !== 'musicgen', sfx: false, theme: rest.theme && !rest.theme.auto ? ['main', 'main2', 'deep'] : [] }; const mu = p.cfg.music; setSkin(p.cfg, K); if (K.id === 'blue') p.cfg.music = mu; // 作品自带的设置盖过了选的样式，再套一次
  await followJob(api, id, p);
}

// ---------------- 工程管理 ----------------
const projects = () => (PROJECTS && fs.existsSync(PROJECTS) ? fs.readdirSync(PROJECTS).filter((d) => fs.existsSync(path.join(PROJECTS, d, 'project.json'))) : []);
/** 放进回收站。别的软件偶尔会短暂占一下（杀毒、文件夹窗口），所以多试几次 */
async function toTrash(id) {
  for (let n = 0; ; n++) try { return await host('trash', dirOf(id)); } catch (e) { console.error(e); if (n < 3) { await new Promise((r) => setTimeout(r, 500)); continue; } throw new Error(`“${id}”没删掉，里面有文件正被别的软件打开（剪映、播放器或文件夹窗口）。关掉它们再删一次，工程还在`); }
}
const busyOf = (id) => [...jobs.values()].find((j) => !j.done && (j.pid === id || j.sub === id)); // sub：合集全部导出时，正轮到哪个工程
async function sizeOf(d) { let n = 0; for (const f of await fs.promises.readdir(d, { withFileTypes: true }).catch(() => [])) { const q = path.join(d, f.name); n += f.isDirectory() ? await sizeOf(q) : (await fs.promises.stat(q).catch(() => ({ size: 0 }))).size; } return n; }
/** 能随时重新生成的中间文件 */
const cacheOf = (id) => ['work/导出', 'work/对比', 'work/试看.mp4', 'work/ip', 'work/parts', 'work/bak', 'work/frames', 'work/draft/img', 'work/draft/edge', 'proj/assets/main.mp4', 'proj/assets/bgm.m4a', 'work/cut.key', 'work/bgm.key'].map((f) => path.join(dirOf(id), f));
/** 哪些剪映草稿在用这些工程文件夹里的素材 */
function draftsUsing(ids) {
  const dirs = ids.map((id) => dirOf(id).replace(/\\/g, '/').toLowerCase() + '/'), out = {};
  const roots = new Set([DR.draftRoot(), ...ids.map((id) => path.dirname(load(id).lastDraft?.dir || ''))].filter((r) => r && r !== '.' && fs.existsSync(r))); // 草稿也可能导出到了别的文件夹
  for (const d of [...roots].flatMap((r) => DR.listDrafts(r))) { try { const m = DR.readDraft(d.dir).json.materials, L = [...(m.videos || []), ...(m.audios || [])].map((v) => String(v.path || '').replace(/\\/g, '/').toLowerCase()); dirs.forEach((q, n) => { if (L.some((f) => f.startsWith(q))) (out[ids[n]] ||= []).push(d.name); }); } catch {} }
  return out;
}
/** 工程文件夹挪了位置：把指向自己里面的路径改对 */
function rebase(id, p) { let n = 0; for (const [o, k] of [[p, 'base'], [p, 'video'], [p.burn || {}, 'src']]) if (o[k] && !fs.existsSync(o[k])) { const f = W(id, path.basename(o[k])); if (/[\\/]work[\\/][^\\/]+$/.test(o[k]) && fs.existsSync(f)) { o[k] = f; n++; } } if (n) save(id, p); return p; }
async function moveProjects(api, from, to) {
  const L = fs.readdirSync(from).filter((d) => fs.existsSync(path.join(from, d, 'project.json'))), was = PROJECTS;
  for (const [n, d] of L.entries()) {
    api.step(`搬工程 ${n + 1}/${L.length}`, (n / L.length) * 100); let id = d, k = 2; while (fs.existsSync(path.join(to, id))) id = `${d}-${k++}`;
    const a = path.join(from, d), b = path.join(to, id);
    try { fs.renameSync(a, b); } catch (e) { if (e.code !== 'EXDEV') throw new Error(`“${d}”搬不动，可能有文件正被别的软件打开：${e.message}`); await fs.promises.cp(a, b, { recursive: true }); fs.rmSync(a, { recursive: true, force: true }); }
    PROJECTS = to; try { rebase(id, load(id)); } finally { PROJECTS = was; }
  }
  return L.length;
}
const TPLS = () => [TPL, ...(PROJECTS ? [path.join(PROJECTS, '模板')] : [])]; // 自己存的模板跟工程放一起，换新版软件不会丢
const tplFile = (name) => TPLS().map((d) => path.join(d, safe(name) + '.json')).reverse().find((f) => fs.existsSync(f));
function sniff(f) { // 拖进来的是什么
  const st = fs.statSync(f); if (st.isDirectory()) return fs.existsSync(path.join(f, 'draft_content.json')) ? 'draft' : fs.existsSync(path.join(f, 'config.json')) && fs.existsSync(path.join(f, 'work')) ? 'kit' : '';
  return /\.(mp4|mov|mkv|flv|avi|m4v|webm|ts)$/i.test(f) ? 'video' : /\.srt$/i.test(f) ? 'srt' : path.basename(f) === 'draft_content.json' ? 'draftfile' : '';
}

// ---------------- 合集 ----------------
const SR = seriesApi({ root: () => PROJECTS, env: () => ({ FF, FP, gpu: gpu() }), venc: VENC, rj, wj, safe, dirOf, W, load, save, jobs, job, left, busyOf, projects, probe, spd, learn, can, silOf, tplOf, blank, newId, analyse, giveWords, hideBurn, applyTemplate, speechParts, writeEngine, flowOf, estimate, exportVideo, exportDraft });

// ---------------- 接口 ----------------
const API = {
  boot: async () => ({ ready: !!E, spare: !!HFBIN, gpu: !!NV, projectsDir: PROJECTS, settings, version: rj(path.join(APP, 'package.json')).version, skins: (await allSkins()).map(({ id, name, tag, colors, ip, sfx, music }) => ({ id, name, tag, colors, ip, sfx, music })), sfxLib: SX.LIB, sfxSets: SX.SETS, sfxUses: SX.USES, runtime: RUNTIME, music: Object.fromEntries(Object.entries(MUSIC).map(([k, [n]]) => [k, { name: n, n: packFiles(k).length }])), quality: Object.fromEntries(Object.entries(RD.QUALITY).map(([k, q]) => [k, q.name])), suggest: path.join(path.dirname(ROOT), '口播剪辑台工程'), old: fs.existsSync(OLD) ? fs.readdirSync(OLD).filter((d) => fs.existsSync(path.join(OLD, d, 'project.json'))) : [] }),
  settings: (b) => { setting(b); if (b.theme) host('theme', b.theme).catch(() => {}); return settings; },
  check: () => ({ job: job('__setup', '检查运行环境', async (api) => { const need = await IN.check(api); initEnv(); return { ready: !!E, need }; }) }),
  install: (b) => ({ job: job('__setup', b.spare ? '安装备用渲染组件' : '安装运行环境', async (api) => { await IN.install(api, b.spare); if (!initEnv()) throw new Error('还有没装好的，可能被安全软件拦了，关掉后再试一次'); return {}; }) }),
  setdir: (b) => {
    const to = path.resolve(String(b.dir || '').trim().replace(/^"|"$/g, '')), from = b.move && (PROJECTS || OLD);
    if (!path.isAbsolute(String(b.dir || '').trim().replace(/^"|"$/g, ''))) throw new Error('先选一个文件夹'); if (to === ROOT || to.startsWith(ROOT + path.sep)) throw new Error('请放在软件文件夹外面，不然换新版软件时会一起丢');
    if ([...jobs.values()].some((j) => !j.done)) throw new Error('有任务正在进行，等它完成再改');
    try { fs.mkdirSync(to, { recursive: true }); const t = path.join(to, '.写入测试'); fs.writeFileSync(t, ''); fs.unlinkSync(t); } catch { throw new Error('这个文件夹不能写入，换一个试试'); }
    return { job: job('__setup', '设置工程位置', async (api) => { if (from && from !== to && fs.existsSync(path.join(from, '合集'))) SR.carry(path.join(from, '合集'), path.join(to, '合集'), to); const n = from && from !== to && fs.existsSync(from) ? await letGo([from], () => moveProjects(api, from, to)) : 0; if (from && from !== to && fs.existsSync(path.join(from, '模板'))) fs.cpSync(path.join(from, '模板'), path.join(to, '模板'), { recursive: true }); if (from && from !== to) fs.rmSync(path.join(from, '合集'), { recursive: true, force: true }); PROJECTS = to; setting({ projectsDir: to }); return { n }; }) };
  },
  home: () => ({ series: SR.list(), projects: projects().map((d) => { const p = load(d); return { id: d, series: p.series?.id, name: p.name, dur: p.dur, n: p.sentences.length, left: p.sentences.filter((x) => x.mark && !x.del).length, out: (rj(W(d, 'timing.json'), {}).TOTAL || 0) / speedOf(p), skin: p.cfg?.skin || 'blue', time: fs.statSync(path.join(PROJECTS, d, 'project.json')).mtimeMs }; }).sort((a, b) => b.time - a.time),
    templates: [...new Set(TPLS().flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d) : [])).filter((f) => f.endsWith('.json')))].map((f) => ({ name: f.slice(0, -5), desc: tplOf(f.slice(0, -5)).desc || '', skin: tplOf(f.slice(0, -5)).cfg?.skin || '', type: rj(path.join(TPL, f), {}).type, speed: tplOf(f.slice(0, -5)).cfg?.speed || 1 })), draftRoot: DR.draftRoot(), projectsDir: PROJECTS }),
  sizes: async () => Object.fromEntries(await Promise.all(projects().map(async (id) => [id, { all: await sizeOf(dirOf(id)), cache: (await Promise.all(cacheOf(id).map(async (f) => { const s = await fs.promises.stat(f).catch(() => null); return !s ? 0 : s.isDirectory() ? sizeOf(f) : s.size; }))).reduce((a, b) => a + b, 0) }]))),
  usage: (b) => draftsUsing(b.ids),
  remove: async (b) => { const bad = b.ids.map(busyOf).find(Boolean); if (bad) throw new Error(`有工程正在“${bad.title}”，等它完成再删`); await letGo(b.ids.map((id) => dirOf(id)), async () => { for (const id of b.ids) await toTrash(id); }); return {}; },
  rename: (b) => { const p = load(b.id); p.name = safe(b.name); if (p.series) p.cfg.title = p.name; save(b.id, p); SR.push(b.id, p); return {}; },
  copy: (b) => { const p = load(b.id), name = safe(p.name + ' 副本'); return { job: job(b.id, '复制工程', async (api) => { api.step('复制文件'); let id = name, n = 2; while (fs.existsSync(dirOf(id))) id = `${name}-${n++}`; const from = dirOf(b.id), skip = new Set([...cacheOf(b.id), path.join(from, '剪映素材'), path.join(from, 'work', 'draft')]); await fs.promises.cp(from, dirOf(id), { recursive: true, filter: (f) => !skip.has(f) && !(path.dirname(f) === from && /-精剪\.(mp4|srt)$/.test(f)) }); const q = load(id), au = p.series?.auto; q.name = id; delete q.lastDraft; delete q.series; if (au) { const c = tplOf(q.template).cfg || {}; if (q.cfg.kicker === au.kicker) q.cfg.kicker = c.kicker || ''; if (q.cfg.outro.end === au.end) q.cfg.outro.end = c.outro?.end || '点赞 · 关注 · 下期见'; delete q.cfg.outro.bye; } // 副本不在合集里，自动写的集数和预告去掉
      for (const [o, k] of [[q, 'base'], [q, 'video'], [q.burn || {}, 'src']]) if (o[k]?.startsWith(from + path.sep)) o[k] = path.join(dirOf(id), path.relative(from, o[k])); save(id, q); return { id }; }) }; },
  clean: (b) => letGo(b.ids.map((id) => dirOf(id)), () => { let n = 0; for (const id of b.ids) if (!busyOf(id)) { for (const f of cacheOf(id)) fs.rmSync(f, { recursive: true, force: true }); n++; } return { n }; }),
  sniff: (b) => ({ kind: sniff(b.path) }),
  log: () => ({ text: fs.readFileSync(path.join(ROOT, '更新日志.txt'), 'utf8').replace(/^\uFEFF/, '') }),
  jobs: () => ({ list: [...jobs.values()].filter((j) => j.name).map(({ kids, log, plan, keys, ...r }) => ({ ...r, ...left({ ...r, plan }) })), busy: [...jobs.values()].some((j) => !j.done) }),
  subs: (b) => ({ job: job(b.id, '处理画面自带的字幕', (api) => setBurn(api, b.id, b)) }),
  drafts: () => DR.listDrafts(DR.draftRoot()),
  pick: async (b) => ({ files: await host('pick', b.kind) }),
  create: async (b) => {
    const tpl = tplOf(b.template), clean = (s) => String(s || '').trim().replace(/^"|"$/g, '');
    const video = clean(b.video), srt = clean(b.srt), dir = clean(b.dir);
    if (b.from === 'video' && !fs.existsSync(video)) throw new Error('找不到这个视频：' + video);
    if (b.sub === 'srt' && b.from === 'video' && !fs.existsSync(srt)) throw new Error('找不到字幕文件：' + srt);
    if (b.from !== 'video' && !fs.existsSync(dir)) throw new Error('找不到文件夹：' + dir);
    const name = safe(b.name || path.basename(b.from === 'video' ? video : dir).replace(/\.[^.]+$/, '')), K = await loadSkin(b.skin || tpl.cfg?.skin), id = newId(name), p = blank(name, video, tpl, b.template); if (b.skin) setting({ skin: b.skin }); p.cfg.touched = tplTouched(tpl.cfg || {}, await loadSkin(tpl.cfg?.skin)); setSkin(p.cfg, K); if (b.speed) p.cfg.speed = +b.speed;
    const n = job(id, '新建工程', async (api) => {
      try {
        if (b.from === 'draft') await fromDraft(api, id, p, dir, tpl);
        else if (b.from === 'kit') await fromKit(api, id, p, dir, K);
        else {
          { const v = probe(video), w = b.sub === 'auto'; api.flow(flowOf(v.dur, [Math.abs(v.fps - 30) > 0.01 || Math.abs(v.avg - 30) > 0.03 ? '转成' : '', '预览小样', '画面布局', '自带字幕', '有变化', w && can('ocr') ? '读画面' : '', w && can('asr') ? '本地识别' : '', can('ocr') || b.sub === 'srt' ? '模糊' : '', '生成预览'])); }
          await analyse(api, id, p); const use = b.sub === 'srt' ? 'srt' : b.sub === 'none' ? '' : p.burn ? 'ocr' : 'asr';
          if (use === 'srt' || (use && can(use))) await giveWords(api, id, p, tpl, { use, srt });
          else { p.sentences = speechParts(silOf(id), p.dur); if (!p.sentences.length) throw new Error('没找到说话的声音'); if (use) p.ask = true; api.step('只剪停顿'); applyTemplate(id, p, tpl); } // ask：打开后问文字从哪来
        }
        if (b.from === 'draft') { if (p.sentences[0]?.noText) p.ask = true; else if (burnShown(p)) await hideBurn(api, id, p); }
        api.step('生成预览'); await writeEngine(id, p); save(id, p); return { id };
      } catch (e) { fs.rmSync(dirOf(id), { recursive: true, force: true }); throw e; }
    });
    return { job: n, id };
  },
  open: async (b) => { const p = rebase(b.id, load(b.id)); if (settings.words?.length) p.clean = { ...p.clean, replace: withWords(p.clean?.replace) }; if (!fs.existsSync(p.base)) throw new Error('原片找不到了，请放回原处：\n' + p.base); const { T } = await writeEngine(b.id, p); return { p, sil: silOf(b.id), follow: rj(W(b.id, 'follow.json'), []), T, pv: Math.round(fs.statSync(W(b.id, 'proxy.mp4')).mtimeMs) }; },
  save: async (b) => { save(b.id, b.p); SR.push(b.id, b.p); const { T } = await writeEngine(b.id, b.p); return { T }; },
  apply: async (b) => { const p = b.p; const tpl = tplOf(b.template); if (b.style) { p.cut = { ...tpl.cut }; p.cfg.style = { ...tpl.style }; p.cfg.speed = tpl.cfg.speed; p.cfg.ip = tpl.cfg.ip; p.cfg.music = tpl.cfg.music; if (tpl.cfg.theme) p.cfg.theme = { ...tpl.cfg.theme }; const was = p.cfg.touched?.theme || []; if (tpl.cfg.sfx) p.cfg.sfx = { ...structuredClone(tpl.cfg.sfx), my: p.cfg.sfx?.my }; p.cfg.touched = tplTouched(tpl.cfg, await loadSkin(tpl.cfg.skin)); if (!tpl.cfg.theme) p.cfg.touched.theme = was; setSkin(p.cfg, await loadSkin(tpl.cfg.skin || p.cfg.skin)); } p.template = b.template; applyTemplate(b.id, p, tpl, b.what); return { p }; },
  /** 有哪些识别组件、装上要下载多少 */
  comps: () => ({ ocr: can('ocr'), asr: can('asr'), mb: { ocr: IN.sizeOf(['ocr']), asr: IN.sizeOf(['asr']), both: IN.sizeOf(['ocr', 'asr']) } }),
  comp: (b) => ({ job: job('__setup', '安装识别组件', async (api) => { await IN.add(api, b.keys); return {}; }) }),
  /** 给工程补文字，再重新自动剪 */
  words: (b) => {
    if (b.use === 'srt') { b.srt = String(b.srt || '').trim().replace(/^"|"$/g, ''); if (!fs.existsSync(b.srt)) throw new Error('找不到字幕文件：' + b.srt); }
    return { job: job(b.id, '补文字', async (api) => {
      const p = b.p, id = b.id; if (b.add?.length) await IN.add(api, b.add);
      if (b.use === 'draft') { b.caps = capsOf(DR.draftToSource(DR.readDraft(p.wait.dir).json)); delete p.wait; }
      api.flow(flowOf(p.dur, [b.use === 'ocr' ? '读画面' : '', (b.use === 'ocr' || b.use === 'asr') && can('asr') ? '本地识别' : '', p.burn || b.box ? '模糊' : '', '生成预览']));
      await giveWords(api, id, p, tplOf(p.template), b); api.step('生成预览'); await writeEngine(id, p); save(id, p); return { n: p.sentences.length, mark: p.sentences.filter((x) => x.mark && !x.del).length };
    }) };
  },
  /** 送进剪映：草稿里只放原片，等用户识别完字幕再取回来 */
  tojy: (b) => {
    const p = b.p, root = DR.draftRoot(), src = p.burn?.src || p.base; if (!root) throw new Error('没找到剪映草稿文件夹，先打开一次剪映再来');
    let name = safe(p.name + '-识别字幕'); { let n = 2; const k = name; while (fs.existsSync(path.join(root, name))) name = `${k}-${n++}`; }
    p.wait = { name, dir: DR.plainDraft({ file: src, w: p.vinfo.w, h: p.vinfo.h, dur: p.dur, root, name }) }; delete p.ask; save(b.id, p); return p.wait;
  },
  jy: (b) => {
    const f = path.join(b.dir, 'draft_content.json'); if (!fs.existsSync(f)) return { gone: true }; if (Date.now() - fs.statSync(f).mtimeMs < 4000) return { n: 0 }; // 刚写过，等它写完
    return { n: DR.draftToSource(DR.readDraft(b.dir).json).caps.length };
  },
  silence: (b) => ({ job: job(b.id, '重新找停顿', async (api) => { api.step('听一遍，找停顿'); await silence(api, b.id, b.p); save(b.id, b.p); return { sil: silOf(b.id), lufs: b.p.lufs, silKey: b.p.silKey }; }) }),
  follow: (b) => ({ job: job(b.id, '重新找放大位置', async (api) => { await followJob(api, b.id, b.p); return { follow: rj(W(b.id, 'follow.json'), []) }; }) }),
  bgm: (b) => ({ job: job(b.id + ' 试听', '拼配乐', async (api) => { const T = rj(W(b.id, 'timing.json')); await ensureBgm(api, b.id, T); return true; }) }),
  estimate: (b) => estimate(b.id, b.q),
  /** 同一时刻换 5 种样式各画一张；frame 是界面截下来的录屏画面 */
  compare: async (b) => {
    const dir = W(b.id, '对比'); fs.mkdirSync(dir, { recursive: true }); const still = { file: path.join(dir, 'frame.jpg'), w: b.w, h: b.h }; fs.writeFileSync(still.file, Buffer.from(b.frame.split(',')[1], 'base64'));
    const L = []; for (const K of await allSkins()) { const sid = shadow(b.id, 'cmp-' + K.id), p = structuredClone(b.p); setSkin(p.cfg, K); await writeEngine(sid, p); L.push({ proj: path.join(dirOf(sid), 'proj'), still, t: b.t, out: path.join(dir, K.id + '.jpg') }); }
    await RD.drawShots(mini(), dir, 'cmp', L, { scale: 0.5, cpu: !gpu() }); return { v: Date.now() };
  },
  /** 导入自己的音效：去掉开头空白、最长 6 秒、统一响度，存在工程里 */
  sfxmine: async (b) => { const n = `my-${b.use}-${Date.now().toString(36)}`, f = path.join(dirOf(b.id), '音效', n + '.mp3'); // 每次用新名字，撤销才回得去
    fs.mkdirSync(path.dirname(f), { recursive: true }); await mini().run(FF, ['-v', 'error', '-y', '-i', b.file, '-vn', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2,aresample=48000', '-t', '6', '-b:a', '160k', f]); return { f: n, name: path.basename(b.file), dur: r3(+spawnSync(FP, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8', windowsHide: true }).stdout) }; },
  render: (b) => ({ job: job(b.id, b.start === undefined ? '导出视频' : '渲染试看', (api) => exportVideo(api, b.id, b), { name: b.start === undefined ? load(b.id).name : '' }) }),
  draft: (b) => ({ job: job(b.id, '导出剪映草稿', (api) => exportDraft(api, b.id, b), { name: load(b.id).name }) }),
  merge: (b) => {
    const p = load(b.id), dir = b.dir || p.lastDraft?.dir; if (!dir) throw new Error('这个工程还没导出过剪映草稿');
    const mf = W(b.id, 'draft', 'map-' + path.basename(dir) + '.json'); if (!fs.existsSync(mf)) throw new Error('这个草稿不是从当前工程导出的。要剪它，请在首页用“从剪映草稿新建”');
    const { json, encrypted } = DR.readDraft(dir), { map, exp } = rj(mf), r = DR.mergeDraft(p, silOf(b.id), json, map, exp);
    return { p, ...r, encrypted }; // 先给界面，由界面走正常的保存（可以撤销）
  },
  decrypt: (b) => { const { json, encrypted } = DR.readDraft(b.dir), out = path.join(PROJECTS, '解密草稿'); fs.mkdirSync(out, { recursive: true }); const f = path.join(out, safe(path.basename(b.dir)) + '.json'); fs.writeFileSync(f, JSON.stringify(json, null, 1)); return { file: f, encrypted }; },
  srt: async (b) => { const p = load(b.id), sp = speedOf(p), f = path.join(dirOf(b.id), safe(p.name) + '-精剪.srt'), { eng, T } = await writeEngine(b.id, p); fs.writeFileSync(f, '\uFEFF' + toSrt(eng.captions.map((c) => ({ start: (c.start + T.INTRO) / sp, end: (c.end + T.INTRO) / sp, text: c.text })))); return { file: f }; },
  tpl: (b) => { const own = path.join(PROJECTS, '模板', safe(b.name) + '.json'); if (b.save) { wj(own, b.save); return { name: safe(b.name) }; } if (b.del) { if (!fs.existsSync(own)) throw new Error('这是软件自带的模板，不能删'); fs.rmSync(own); return {}; } return tplOf(b.name); },
  job: (b) => { const j = jobs.get(b.n); if (!j) throw new Error('任务不存在'); const { kids, plan, keys, ...r } = j; return { ...r, log: j.log.slice(-12), ...left(j) }; },
  ...SR.api,
  cancel: (b) => { const j = jobs.get(b.n); if (j && !j.done) kill(j); return {}; },
  show: (b) => { spawn('explorer.exe', [`/select,"${path.resolve(b.file)}"`], { windowsVerbatimArguments: true }); return {}; },
  play: (b) => { spawn('explorer.exe', [path.resolve(b.file)]); return {}; },
};

const WHO = whoApi({ DATA, dirOf, rj, wj, load, projects, settings, setting, job, IN, RUNTIME, ENGINE });
Object.assign(API, WHO.api, coverApi({ dirOf, load, who: WHO.find, FF: () => FF, mini, drawShots: RD.drawShots, gpu, IN, RUNTIME, ENGINE, job }));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };
const sending = new Set(), gone = new Set(); // 正在发给界面的文件；正要删或搬的文件夹
const inside = (f, d) => path.resolve(f).startsWith(path.resolve(d) + path.sep);
function pour(res, f, o) { const s = fs.createReadStream(f, o), x = { f, res, s, end: new Promise((ok) => s.on('close', () => { sending.delete(x); ok(); })) }; sending.add(x); s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res); } // 界面不要了就马上放开文件
/** 删或搬文件夹前，先放开自己占着的文件，做的时候也不再打开 */
async function letGo(dirs, fn) {
  dirs.forEach((d) => gone.add(d)); try { const L = [...sending].filter((x) => dirs.some((d) => inside(x.f, d))); for (const x of L) { x.s.destroy(); x.res.destroy(); } await Promise.all(L.map((x) => x.end)); return await fn(); } finally { dirs.forEach((d) => gone.delete(d)); }
}
function sendFile(req, res, f) {
  if (!fs.existsSync(f) || [...gone].some((d) => inside(f, d))) { res.writeHead(404); return res.end(); }
  const st = fs.statSync(f), type = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  const h = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
  if (m) { const a = m[1] ? +m[1] : 0, b = m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1; if (a > b) { res.writeHead(416); return res.end(); } res.writeHead(206, { ...h, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Content-Length': b - a + 1 }); pour(res, f, { start: a, end: b }); } else { res.writeHead(200, { ...h, 'Content-Length': st.size }); pour(res, f); }
}
const server = http.createServer(async (req, res) => {
  try {
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host || '')) { res.writeHead(403); return res.end(); }
    const u = new URL(req.url, 'http://x'), seg = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (req.method === 'POST' && seg[0] === 'api') {
      if (!req.headers['x-kb']) { res.writeHead(403); return res.end(); } // 防止别的网页偷偷调用
      const bufs = []; for await (const b of req) bufs.push(b);
      if (seg[1] === 'quit') { res.end('{}'); return setTimeout(() => process.exit(0), 100); }
      const fn = Object.hasOwn(API, seg[1]) ? API[seg[1]] : null; let out;
      try { if (!fn) throw new Error('没有这个接口'); out = await fn(bufs.length ? JSON.parse(Buffer.concat(bufs).toString('utf8')) : {}); } catch (e) { out = { error: e.message }; if (process.env.KB_DEBUG) console.error(e); }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); return res.end(JSON.stringify(out));
    }
    if (seg.some((s) => s === '..' || /[\\/:]/.test(s))) { res.writeHead(403); return res.end(); }
    if (!seg.length) return sendFile(req, res, path.join(APP, 'src/ui.html'));
    if (seg[0] === 'src') return sendFile(req, res, path.join(APP, 'src', ...seg.slice(1)));
    if (seg[0] === 'engine' && (seg[1] === 'fonts' || seg[1] === 'gen')) return sendFile(req, res, path.join(ENGINE, ...seg.slice(1))); // 封面用的字体和小人
    if (seg[0] === 'who') return sendFile(req, res, WHO.file(seg[1], seg[2]));
    if (seg[0] === 'gsap.js') return sendFile(req, res, path.join(ENGINE, 'lib/gsap.min.js'));
    if (seg[0] === 'icons.mjs') return sendFile(req, res, path.join(ENGINE, 'gen/icons.mjs'));
    if (seg[0] === 'sfx') return sendFile(req, res, sfxPath('', seg[1]));
    if (seg[0] === 'music' && MUSIC[seg[1]]) return sendFile(req, res, packFiles(seg[1])[+seg[2]] || '');
    if (seg[0] === 'p') { // /p/<工程>/work|assets|comp/…
      if (seg[2] === 'cover') { const f = W(seg[1], 'cover-l.jpg'), v = W(seg[1], 'proxy.mp4'); if (E && fs.existsSync(v) && !(fs.existsSync(f) && fs.statSync(f).mtimeMs > fs.statSync(v).mtimeMs)) await new Promise((r) => spawn(FF, ['-v', 'error', '-y', '-ss', String(load(seg[1]).dur * 0.2), '-i', v, '-frames:v', '1', '-vf', 'scale=960:-2', '-q:v', '4', '-update', '1', f], { windowsHide: true }).on('close', r).on('error', r)); return sendFile(req, res, f); }
      if (seg[2] === '小人') return sendFile(req, res, path.join(dirOf(seg[1]), '小人', ...seg.slice(3)));
      if (seg[2] === '封面') return sendFile(req, res, path.join(dirOf(seg[1]), '封面', ...seg.slice(3)));
      if (seg[2] === 'work') return sendFile(req, res, W(seg[1], ...seg.slice(3)));
      if (seg[2] === 'comp' && seg[3] !== 'assets') { // 把 <template> 里的画面拆出来，当成独立页面放进预览
        const f = path.join(dirOf(seg[1]), 'proj/compositions', seg[3] + '.html'); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
        const body = fs.readFileSync(f, 'utf8').replace(/^\s*<template>/, '').replace(/<\/template>\s*$/, '');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:1920px;height:1080px;overflow:hidden;background:transparent}</style><script src="/gsap.js"></script><script>window.__timelines={}</script></head><body>${body}</body></html>`);
      }
      return sendFile(req, res, path.join(dirOf(seg[1]), 'proj/assets', ...seg.slice(seg[2] === 'comp' ? 4 : 3)));
    }
    res.writeHead(404); res.end();
  } catch (e) { res.writeHead(500); res.end(e.message); }
});
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? '端口被占用：软件可能已经开着' : e.message); process.exit(e.code === 'EADDRINUSE' ? 3 : 1); });
server.listen(PORT, '127.0.0.1', () => { process.send?.({ port: server.address().port }); console.log('READY ' + server.address().port); });
