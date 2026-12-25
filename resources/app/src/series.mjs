// 合集：长草稿、长视频分成几集。每集是一个普通工程，合集文件（工程目录/合集/<id>.json）只记顺序、标题、共用的样式和没做完的切口
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { parseSrt, setSkin, tplTouched, burnShown, short } from './core.mjs';
import { mainFirst, segsOf, capsIn, piece, pausesIn, suggest, FPS, LONG } from './split.mjs';
import * as DR from './draft.mjs';
import { loadSkin } from '../engine/gen/skins/index.mjs';

const SHARE = ['skin', 'theme', 'autoTheme', 'touched', 'ip', 'who', 'music', 'sfx', 'style', 'speed']; // 全部集共用的设置
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function seriesApi(X) {
  const { rj, wj, safe, dirOf, W, load, save, jobs, job, busyOf, projects } = X;
  const home = () => path.join(X.root(), '合集'), file = (id) => { if (!/^[a-z0-9]+$/.test(id)) throw new Error('合集编号不对'); return path.join(home(), id + '.json'); };
  const read = (id) => rj(file(id), null), clean = (s) => String(s || '').trim().replace(/^"|"$/g, '');
  /** 改合集文件：每次都重新读，后台在做和界面在改互不覆盖 */
  const edit = (id, fn) => { const s = read(id); if (!s) throw new Error('这个合集不在了'); fn(s); wj(file(id), s); return s; };
  const jobOf = (id) => [...jobs.values()].find((j) => !j.done && j.pid === '合集:' + id);

  // ---------------- 全部集共用的设置、集数和预告 ----------------
  const pick = (p) => ({ cfg: Object.fromEntries(SHARE.filter((k) => p.cfg[k] !== undefined).map((k) => [k, p.cfg[k]])), replace: p.clean?.replace || [] });
  /** 自己导入的音效存在各自工程里：借合集文件夹过一手 */
  const mySfx = (id, cfg, out) => { for (const { f } of Object.values(cfg.sfx?.my || {})) { const L = [path.join(dirOf(id), '音效', f + '.mp3'), path.join(home(), '音效', f + '.mp3')], [a, b] = out ? L : L.reverse(); if (fs.existsSync(a) && !fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); } } };
  /** 给这一集套上共用设置，写好集数和下集预告（用户改过的那处不动） */
  function dress(s, ep, id, p) {
    const n = s.eps.indexOf(ep), N = s.eps.length, next = s.eps[n + 1], was = p.series?.auto, own = p.series?.own;
    const auto = N > 1 ? { kicker: `第 ${n + 1} 集 / 共 ${N} 集`, end: next ? `下一集：${short(next.title, 18)}` : '全部讲完了 · 点赞 · 关注' } : { kicker: '', end: '点赞 · 关注 · 下期见' };
    if (!was || p.cfg.kicker === was.kicker) p.cfg.kicker = auto.kicker;
    if (!was || p.cfg.outro.end === was.end) p.cfg.outro.end = auto.end;
    if (next || N < 2) delete p.cfg.outro.bye; else p.cfg.outro.bye = '谢谢观看！'; // 小人在片尾说的话，默认是“下节课见”
    p.series = { id: s.id, n: n + 1, key: ep.key, auto, ...(own ? { own } : {}) };
    if (own || !s.shared) return p;
    for (const k of SHARE) if (s.shared.cfg[k] === undefined) delete p.cfg[k]; else p.cfg[k] = structuredClone(s.shared.cfg[k]);
    p.clean = { ...p.clean, replace: structuredClone(s.shared.replace) }; mySfx(id, p.cfg, false); return p;
  }
  const holds = (ep, id = ep.pid) => !!id && rj(path.join(dirOf(id), 'project.json'), null)?.series?.key === ep.key;
  /** 读工程时用：跟上合集里最新的一份。不在合集里的原样返回 */
  function pull(id, p) {
    if (!p.series || id.includes(':')) return p; const s = read(p.series.id); let ep = s?.eps.find((e) => e.pid === id);
    if (s && !ep) { ep = s.eps.find((e) => e.key === p.series.key); if (ep && !holds(ep)) { ep.pid = id; wj(file(s.id), s); } else ep = null; } // 搬位置时重名，工程文件夹换了名字
    if (!ep) { delete p.series; return p; } return dress(s, ep, id, p);
  }
  /** 存工程时用：标题和共用设置记进合集文件，别的集下次打开、导出就跟上 */
  function push(id, p) {
    const s = p.series && read(p.series.id), ep = s?.eps.find((e) => e.pid === id); if (!ep) return;
    const t = p.cfg.title || p.name, sh = p.series.own ? s.shared : pick(p); if (ep.title === t && same(sh, s.shared)) return;
    ep.title = t; if (!p.series.own) { s.shared = sh; mySfx(id, p.cfg, true); } wj(file(s.id), s);
  }
  /** 上次做到一半关了软件，留下的半成品（还没有 project.json）清掉 */
  const scrap = (ep) => { if (ep.pid && !fs.existsSync(path.join(dirOf(ep.pid), 'project.json'))) fs.rmSync(dirOf(ep.pid), { recursive: true, force: true }); };
  /** 搬工程位置时把合集带过去。上回搬到一半失败的，已经在新位置的集要留着 */
  function carry(a, b, to) {
    const old = new Map(fs.existsSync(b) ? fs.readdirSync(b).filter((f) => f.endsWith('.json')).map((f) => [f, rj(path.join(b, f), null)]) : []); fs.cpSync(a, b, { recursive: true });
    for (const [f, o] of old) { const s = rj(path.join(a, f), null); if (!o || !s) continue; const have = o.eps.filter((e) => e.pid && rj(path.join(to, e.pid, 'project.json'), null)?.series?.key === e.key), eps = o.eps.map((e) => s.eps.find((x) => x.key === e.key) || (have.includes(e) ? e : null)).filter(Boolean); s.eps = [...eps, ...s.eps.filter((e) => !eps.includes(e))]; wj(path.join(b, f), s); }
  }
  /** 全部合集。工程已经删掉的集顺手去掉，集数就跟着更新 */
  function list() {
    if (!X.root() || !fs.existsSync(home())) return []; let at = null;
    const L = fs.readdirSync(home()).filter((f) => f.endsWith('.json')).map((f) => read(f.slice(0, -5))).filter(Boolean).map((s) => {
      const busy = jobOf(s.id), eps = s.eps.filter((e) => { if (e.state !== 'ok' || holds(e)) return true; at ||= new Map(projects().map((d) => [rj(path.join(dirOf(d), 'project.json'), {}).series?.key, d])); e.pid = at.get(e.key); return !!e.pid; });
      if (!same(eps, s.eps) || eps.some((e, n) => e.pid !== s.eps[n].pid)) { s.eps = eps; if (eps.length) wj(file(s.id), s); else fs.rmSync(file(s.id), { force: true }); }
      return { id: s.id, name: s.name, time: s.time, speed: s.shared?.cfg.speed || s.speed || 1, busy: busy && { n: busy.n, title: busy.title, cur: busy.cur, step: busy.step, pct: Math.round(X.left(busy)?.all ?? busy.pct) }, eps: s.eps.map((e, n) => ({ key: e.key, n: n + 1, title: e.title, pid: e.state === 'ok' ? e.pid : null, state: busy?.cur === e.key ? 'now' : e.state, err: e.err, dur: e.dur })) };
    });
    return L.filter((s) => s.eps.length).sort((a, b) => b.time - a.time);
  }

  // ---------------- 读草稿、读长视频 ----------------
  function source(b) {
    if (b.from === 'draft') { const dir = clean(b.dir); if (!fs.existsSync(dir)) throw new Error('找不到文件夹：' + dir); const S = DR.draftToSource(mainFirst(DR.readDraft(dir).json)); return { ...S, name: path.basename(dir) }; }
    const f = clean(b.video); if (!fs.existsSync(f)) throw new Error('找不到这个视频：' + f); const v = X.probe(f); if (!v.audio) throw new Error('这条视频没有声音，没法按口播剪');
    return { clips: [{ file: f, a: 0, len: v.dur, o: 0, d: v.dur, speed: 1, vol: 1 }], caps: b.srt ? parseSrt(fs.readFileSync(clean(b.srt), 'utf8')) : [], others: 0, canvas: null, name: path.basename(f).replace(/\.[^.]+$/, '') };
  }
  const big = (b, g) => g.dur > LONG || b.from === 'video'; // 能切开的段：太长的，和直接导入的视频
  const rate = () => X.spd().make || 0.38; // 做一秒片子大概要几秒，做过一集就按实际的算
  /** 听一遍素材，找出这一段里的停顿 */
  async function pauses(api, clips, k, all) {
    const sil = {}, files = [...new Set(clips.filter((c) => !c.photo).map((c) => c.file))];
    for (const f of files) {
      const L = clips.filter((c) => c.file === f), a = Math.min(...L.map((c) => c.f0)) / FPS, z = Math.max(...L.map((c) => c.f0 + c.n)) / FPS; if (!X.probe(f).audio) continue;
      api.step(`听第 ${k} / ${all} 段，找适合切开的停顿`); const log = await api.ff(['-ss', String(a), '-t', String(z - a), '-i', f, '-map', '0:a:0', '-af', 'silencedetect=noise=-32dB:d=0.3', '-f', 'null', '-'], z - a, true); let s = null; sil[f] = [];
      for (const m of log.matchAll(/silence_(start|end): (-?[\d.]+)/g)) if (m[1] === 'start') s = Math.max(0, +m[2]); else if (s !== null) { sil[f].push([a + s, a + +m[2]]); s = null; }
    }
    return pausesIn(clips, sil);
  }

  // ---------------- 做一集 ----------------
  /** 把一集的切口拼成一条恒定 30 帧的底片。挨着的切口合成一批，一批一次解码，画面和声音按同一组帧号挑，所以一帧不差 */
  async function stitch(api, id, ep, canvas, out) {
    const lost = ep.clips.find((c) => !fs.existsSync(c.file)); if (lost) throw new Error('找不到素材，请放回原处再重做：' + lost.file);
    const { FF, FP, gpu } = X.env(), d = W(id, 'parts'), G = [], f = (n, x) => path.join(d, n + x); fs.mkdirSync(d, { recursive: true });
    for (const c of ep.clips) for (let k = 0; k < c.n; k += 3600) {
      const key = JSON.stringify([c.file, c.crop, c.vol, c.photo]), a = c.f0 + k, n = Math.min(3600, c.n - k), g = G[G.length - 1], e = g?.L[g.L.length - 1];
      if (g && !c.photo && g.key === key && g.n < 2700 && g.L.length < 60 && a >= e[0] + e[1] && a - e[0] - e[1] < 300) { g.L.push([a, n]); g.n += n; } else G.push({ key, c, L: [[a, n]], n });
    }
    const all = G.reduce((s, g) => s + g.n, 0), say = '拼这一集的底片', cw = canvas && Math.min(1920, canvas.width || 1920) & ~1, ch = canvas && Math.round((cw * (canvas.height || 1080)) / (canvas.width || 1920) / 2) * 2, sound = {}; let done = 0;
    const fit = canvas ? `scale=${cw}:${ch}:force_original_aspect_ratio=decrease,pad=${cw}:${ch}:(ow-iw)/2:(oh-ih)/2` : 'crop=trunc(iw/2)*2:trunc(ih/2)*2';
    async function one(g, i) {
      const { c, L } = g, base = c.photo ? 0 : Math.max(0, L[0][0] - 30), end = L[L.length - 1], len = (end[0] + end[1] - base) / FPS + 0.5, k = c.crop || {}, x0 = k.upper_left_x || 0, y0 = k.upper_left_y || 0, x1 = k.lower_right_x ?? 1, y1 = k.lower_right_y ?? 1;
      const has = !c.photo && (sound[c.file] ??= X.probe(c.file).audio), on = c.photo ? '1' : L.map(([a, n]) => `between(n,${a - base},${a - base + n - 1})`).join('+');
      fs.writeFileSync(f(i, '.filter'), `[0:v:0]fps=${FPS}:start_time=0,select='${on}',crop=iw*${x1 - x0}:ih*${y1 - y0}:iw*${x0}:ih*${y0},${fit},setsar=1,format=yuv420p,setpts=N/${FPS}/TB,tpad=stop=-1:stop_mode=clone[v];`
        + (has ? `[0:a:0]aresample=48000:async=1:first_pts=0,aformat=sample_fmts=s16:channel_layouts=stereo,asetnsamples=${48000 / FPS}:p=1,aselect='${on}',asetpts=N/SR/TB,volume=${c.vol ?? 1},apad=whole_len=${(g.n * 48000) / FPS}` : 'anullsrc=r=48000:cl=stereo') + `,atrim=end_sample=${(g.n * 48000) / FPS}[a]`);
      await api.ff([...(c.photo ? ['-loop', '1', '-framerate', String(FPS)] : ['-ss', String(base / FPS)]), '-t', String(len), '-i', c.file, '-/filter_complex', f(i, '.filter'), '-map', '[v]', '-frames:v', String(g.n), ...X.venc(17).map((a) => (a === 'p5' ? 'p2' : a)), '-bf', '0', '-g', '30', '-forced-idr', '1', '-f', 'h264', f(i, '.h264'), '-map', '[a]', '-f', 's16le', f(i, '.pcm')]);
      done += g.n; api.tick(say, (done / all) * 95);
    }
    api.step(say); let next = 0, bad = null; // 三批一起做；有一批失败就等在做的停下再报
    await Promise.all(Array.from({ length: gpu ? 3 : 2 }, async () => { while (!bad && next < G.length) { const i = next++; await one(G[i], i).catch((e) => (bad ||= e)); } })); if (bad) throw bad;
    for (const x of ['.h264', '.pcm']) for (let i = 0; i < G.length; i++) { fs.appendFileSync(f('all', x), fs.readFileSync(f(i, x))); fs.rmSync(f(i, x)); }
    await api.ff(['-r', String(FPS), '-f', 'h264', '-i', f('all', '.h264'), '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', f('all', '.pcm'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]);
    const got = +(await api.run(FP, ['-v', 'error', '-select_streams', 'v', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', out], { keep: true })).trim(); if (got !== all) throw new Error(`底片拼出来 ${got} 帧，应该是 ${all} 帧`);
    fs.rmSync(d, { recursive: true, force: true });
  }
  async function make(api, s, ep, id) {
    const tpl = X.tplOf(s.template), p = X.blank(id, '', tpl, s.template), p0 = ep.caps.length, can = X.can; p.name = p.cfg.title = ep.title; if (s.speed > 1) p.cfg.speed = s.speed; else delete p.cfg.speed;
    p.cfg.touched = tplTouched(tpl.cfg || {}, await loadSkin(tpl.cfg?.skin)); setSkin(p.cfg, await loadSkin(s.skin || tpl.cfg?.skin));
    api.flow([['拼这一集', ep.dur * 0.07], ...X.flowOf(ep.dur, ['预览小样', '画面布局', '自带字幕', '有变化', !p0 && can('ocr') ? '读画面' : '', !p0 && can('asr') ? '本地识别' : '', can('ocr') ? '模糊' : '', '生成预览'])]);
    p.video = W(id, '草稿拼接.mp4'); await stitch(api, id, ep, s.canvas, p.video); await X.analyse(api, id, p);
    const wear = () => { const now = read(s.id); dress(now, now.eps.find((e) => e.key === ep.key), id, p); }; wear(); // 先跟上别的集的样式，自动编排要看版式
    if (p0) { p.sentences = ep.caps.map((c, n) => ({ i: n + 1, ...c })); X.applyTemplate(id, p, tpl); if (burnShown(p)) await X.hideBurn(api, id, p); }
    else {
      const use = p.burn ? 'ocr' : 'asr'; let ok = can(use); if (ok) try { await X.giveWords(api, id, p, tpl, { use }); } catch (e) { if (api.stopped()) throw e; ok = false; api.log('没拿到文字，先只剪停顿：' + e.message); }
      if (!ok) { p.sentences = X.speechParts(X.silOf(id), p.dur); if (!p.sentences.length) throw new Error('没找到说话的声音'); p.ask = true; api.step('只剪停顿'); X.applyTemplate(id, p, tpl); } // ask：打开后问文字从哪来
    }
    wear(); api.step('生成预览'); await X.writeEngine(id, p); save(id, p);
    edit(s.id, (n) => { const e = n.eps.find((x) => x.key === ep.key); n.shared ||= pick(p); e.state = 'ok'; e.pid = id; e.dur = p.dur; delete e.clips; delete e.caps; delete e.err; });
  }
  /** 总任务里的一集：步骤前面写第几集，剩余时间算上后面几集 */
  const part = (api, pre, rest) => ({ ...api, at: Date.now(), step: (t, p) => api.step(pre + t, p), tick: (t, p) => api.tick(pre + t, p), plan: (a) => api.plan([...a, rest]), flow: (L) => api.flow([...L, ['\0', rest]]) });
  /** 一集一集做，先做好的先能打开；某集失败只记在那一集上。only：只做这一集 */
  const run = (sid, only) => job('合集:' + sid, only ? '重做一集' : '做合集', async (api, j) => {
    const bad = new Set();
    for (;;) {
      const s = read(sid), n = s.eps.findIndex((e) => e.state === 'wait' && (!only || e.key === only)), ep = s.eps[n]; if (!ep) break;
      scrap(ep);
      const id = X.newId(ep.title), t0 = Date.now(); j.cur = ep.key; edit(sid, (x) => { x.eps[n].pid = id; delete x.eps[n].err; });
      try { await make(part(api, `第 ${n + 1} 集　`, only ? 0 : s.eps.slice(n + 1).filter((e) => e.state === 'wait').reduce((a, e) => a + e.dur * rate(), 0)), s, ep, id); bad.delete(ep.key); X.learn('make', (Date.now() - t0) / 1000 / ep.dur); } catch (e) {
        fs.rmSync(dirOf(id), { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); if (api.stopped()) throw e;
        console.error(e); bad.add(ep.key); edit(sid, (x) => { const k = x.eps.find((y) => y.key === ep.key); k.state = 'err'; k.err = e.message; delete k.pid; });
      }
    }
    const { eps } = read(sid), no = eps.flatMap((e, n) => (bad.has(e.key) ? [n + 1] : [])); if (eps.length === 1 && eps[0].state === 'ok') fs.rmSync(file(sid)); // 只有一集就是普通工程
    j.cur = null; if (no.length) throw new Error(`第 ${no.join('、')} 集没做成，别的不受影响。到首页的合集里点“重做这一集”`); return { note: only ? '做好了' : '全部做好了，在首页点合集就能看到' };
  }, { name: read(sid).name });
  const ready = (id) => { list(); const s = read(id), L = s?.eps.filter((e) => e.state === 'ok') || []; if (!L.length) throw new Error('还没有做好的集'); return { s, L }; };

  return { pull, push, list, carry, api: {
    /** 看看一份草稿、一条长视频会分成几段。long：该走分段向导 */
    split: (b) => {
      const S = source(b), G = segsOf(S.clips, +b.gap || 1), sp = S.clips.filter((c) => c.speed !== 1).length > S.clips.length / 2 ? S.clips.find((c) => c.speed !== 1).speed : 1;
      return { name: S.name, long: G.length > 1 || G[0].dur > (b.from === 'draft' ? LONG : 1800), total: G[G.length - 1].o + G[G.length - 1].d, speed: sp, others: S.others, words: S.caps.length > 0, asr: X.can('asr'), rate: rate(),
        segs: G.map((g) => ({ o: g.o, d: g.d, dur: g.dur, n: g.clips.length, long: big(b, g), caps: big(b, g) ? capsIn(g.clips, S.caps) : [] })) };
    },
    /** 第 seg 段拼好以后第 t 秒的画面 */
    splitpic: (b) => new Promise((ok, no) => { const g = segsOf(source(b).clips, +b.gap || 1)[b.seg], x = g.clips.findLast((k) => k.u / FPS <= b.t) || g.clips[0], c = spawn(X.env().FF, ['-v', 'error', ...(x.photo ? [] : ['-ss', String((x.f0 - x.u) / FPS + b.t)]), '-i', x.file, '-frames:v', '1', '-vf', 'scale=256:-2', '-c:v', 'mjpeg', '-f', 'image2pipe', '-'], { windowsHide: true }), L = []; c.stdout.on('data', (x) => L.push(x)); c.on('error', no); c.on('close', () => ok({ src: L.length ? 'data:image/jpeg;base64,' + Buffer.concat(L).toString('base64') : '' })); }),
    /** 给太长的几段找切点：{ 第几段: { pauses, cuts } } */
    splitcuts: (b) => ({ job: job('分段' + Date.now(), '找切点', async (api) => {
      const S = source(b), G = segsOf(S.clips, +b.gap || 1).map((g, i) => [i, g]).filter(([, g]) => big(b, g)), out = {};
      for (const [k, [i, g]] of G.entries()) { const caps = capsIn(g.clips, S.caps); let P = await pauses(api, g.clips, k + 1, G.length); if (!P.length) P = caps.slice(1).map((c, n) => [caps[n].e, c.s]).filter(([x, y]) => y - x >= 0.4); out[i] = { pauses: P, cuts: suggest(g.dur, P, caps) }; }
      return out;
    }) }),
    /** 建合集，马上开始做。b.eps：[{ seg 第几段, a, b 从几秒到几秒, title }] */
    seriesnew: (b) => {
      if (!b.eps?.length) throw new Error('一段都没选'); const S = source(b), G = segsOf(S.clips, +b.gap || 1), id = Date.now().toString(36);
      const eps = b.eps.map((e, n) => { const g = G[e.seg], x = piece(g.clips, capsIn(g.clips, S.caps), e.a, e.b); return { key: id + '-' + n, title: safe(e.title), state: 'wait', dur: x.clips.reduce((a, c) => a + c.n, 0) / FPS, ...x }; });
      wj(file(id), { v: 1, id, name: safe(b.name || S.name), time: Date.now(), template: b.template, skin: b.skin, speed: +b.speed || 1, canvas: S.canvas, shared: null, eps }); return { id, job: run(id) };
    },
    series: () => ({ list: list() }),
    /** 接着做没做完的；给了 key 就只重做那一集（正在做别的集时排到队里） */
    seriesrun: (b) => {
      const j = jobOf(b.id); if (j && j.title !== '做合集') throw new Error(`这个合集正在“${j.title}”，等它完成再来`); if (b.key) edit(b.id, (s) => { const e = s.eps.find((x) => x.key === b.key); if (e.state === 'ok') throw new Error('这一集已经做好了'); e.state = 'wait'; delete e.err; });
      if (j && b.key) return {}; return { job: run(b.id, b.key) };
    },
    seriesset: (b) => { edit(b.id, (s) => { s.name = safe(b.name); }); return {}; },
    /** 去掉没做成的一集；不给 key 就去掉整个合集的记录（工程由界面先删） */
    seriesdel: (b) => { if (jobOf(b.id)) throw new Error('这个合集正在忙，先停下来再删'); for (const e of read(b.id)?.eps || []) if ((!b.key || e.key === b.key) && e.state !== 'ok') scrap(e); if (b.key) edit(b.id, (s) => { s.eps = s.eps.filter((e) => e.key !== b.key || e.state === 'ok'); }); else fs.rmSync(file(b.id), { force: true }); return {}; },
    /** 这一集单独设置，或者改回和大家一样 */
    seriesown: (b) => { const p = load(b.id); if (!p.series) throw new Error('这个工程不在合集里'); if (b.own) p.series.own = true; else delete p.series.own; save(b.id, pull(b.id, p)); return {}; },
    seriesest: (b) => ({ sec: ready(b.id).L.reduce((a, e) => a + X.estimate(e.pid, b.q).sec, 0) }),
    /** 按顺序全部导出。b.kind：video 或 draft */
    seriesout: (b) => { const { s, L } = ready(b.id), draft = b.kind === 'draft'; return { job: job('合集:' + b.id, draft ? '导出全部剪映草稿' : '导出全部视频', async (api, j) => {
      const bad = []; let size = 0;
      for (const [k, e] of L.entries()) {
        const n = s.eps.indexOf(e) + 1, a = part(api, `第 ${n} 集（${k + 1}/${L.length}）　`, draft ? (L.length - k - 1) * 40 : L.slice(k + 1).reduce((t, x) => t + X.estimate(x.pid, b.q).sec, 0));
        while (busyOf(e.pid)) { a.tick('等这一集的另一个任务做完', 0); await new Promise((r) => setTimeout(r, 500)); }
        j.cur = e.key; j.sub = e.pid; try { const r = await (draft ? X.exportDraft : X.exportVideo)(a, e.pid, { q: b.q }); size += r.size || 0; } catch (x) { if (api.stopped()) throw x; console.error(x); bad.push(`第 ${n} 集：${x.message}`); } finally { j.sub = null; }
      }
      if (bad.length) throw new Error(`${L.length - bad.length} 集导出好了，${bad.length} 集没成功。${bad.join('；')}`); return { note: draft ? `${L.length} 份草稿都在剪映里了` : `${L.length} 集都导出好了，在各集自己的工程文件夹里`, size };
    }, { name: s.name }) }; },
  } };
}
