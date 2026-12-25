// 自己画帧的渲染器：开看不见的窗口，加载和预览同一套画面，一帧一帧跳时间，把像素直接交给 ffmpeg。
// 用法：口播剪辑台.exe --render <任务.json>（server.mjs 调用，单独一个进程，不影响剪辑窗口）
// 每帧最下面多画几行写帧号，收到像素先对帧号，对不上就等或重画，所以不会错帧。
// 任务两种：chunks（出视频，按小块存，没变的块直接用上次的）、shots（截单张图、量文字位置）
const { app, BrowserWindow, protocol, nativeImage } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');

const J = JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--render') + 1], 'utf8'));
const fps = J.fps || 30, SC = J.scale || 1, VW = J.w || 1920, VH = J.h || 1080, MARK = 12, BITS = 20, CELL = 12;
const PW = Math.round(VW * SC), PH = Math.round(VH * SC); // 实际出来的像素
app.setPath('userData', J.tmp);
app.commandLine.appendSwitch('force-device-scale-factor', '1'); // 缩小画用页面缩放，系统缩放出来的尺寸不准
app.commandLine.appendSwitch('force-color-profile', 'srgb');
if (J.cpu) app.disableHardwareAcceleration();
protocol.registerSchemesAsPrivileged([{ scheme: 'kb', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

const FAIL = (process.env.KB_FAIL || '').split(','); // 测试用：假装某一步在这台电脑上不行（gpu、paint、nvenc、draw）
let alive = Date.now(); setInterval(() => { if (Date.now() - alive > 90000) die(new Error('一分半钟没有反应')); }, 5000);
const say = (s) => { alive = Date.now(); process.stdout.write(s + '\n'); };
const bye = () => process.stdout.write('', () => process.kill(process.pid, 'SIGKILL')); // 正常退出要等十几秒，直接结束；成没成看 J.out
const die = (e) => { fs.writeFileSync(J.out, JSON.stringify({ error: String(e?.message || e) })); process.stderr.write(String(e?.stack || e) + '\n'); bye(); };
process.on('uncaughtException', die); process.on('unhandledRejection', die);

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const html = (s) => new Response(s, { headers: { 'content-type': 'text/html; charset=utf-8' } });
const SH = J.shift || { x: 0, y: 0, w: VW, h: VH }; // 只要画面里的一块时，把整层挪过去
let P = J.proj, still = null, video = null, vfd = null; // 当前在画哪个工程

/** mp4 里 H.264 的解码参数（avcC） */
function openVideo(f) {
  const fd = fs.openSync(f, 'r'), size = fs.fstatSync(fd).size, h = Buffer.alloc(16); let o = 0, moov = null;
  while (o < size && !moov) { fs.readSync(fd, h, 0, 16, o); let n = h.readUInt32BE(0); if (n === 1) n = Number(h.readBigUInt64BE(8)); if (n < 8) break; if (h.toString('latin1', 4, 8) === 'moov') { moov = Buffer.alloc(n); fs.readSync(fd, moov, 0, n, o); } o += n; }
  const i = moov ? moov.indexOf('avcC') : -1; if (i < 0) throw new Error('正片不是 H.264，换旧方法画');
  const desc = moov.subarray(i + 4, i - 4 + moov.readUInt32BE(i - 4));
  vfd = fd; return { desc: [...desc], codec: 'avc1.' + desc.subarray(1, 4).toString('hex') };
}

/** 把 HyperFrames 的 index.html 变成能直接跳时间的页面：视频换成画布，每层放进 iframe */
function page() {
  const comps = [], bits = Array.from({ length: BITS }, (_, i) => `<i style="position:absolute;left:${i * CELL}px;top:${VH}px;width:${CELL}px;height:${MARK}px;background:#000"></i>`).join('');
  return fs.readFileSync(path.join(P, 'index.html'), 'utf8')
    .replace(/<video id="mainv"[^>]*><\/video>/, `<canvas id="mainv" width="${(video || still)?.w || 2}" height="${(video || still)?.h || 2}"></canvas>`)
    .replace(/<audio[^>]*><\/audio>/g, '')
    .replace(/<div id="(\w+)" data-composition-id="\1" data-composition-src="[^"]*" data-start="([\d.]+)" data-duration="([\d.]+)"[^>]*style="z-index:(\d+)"><\/div>/g, (_, id, a, d, z) => { if (J.only && id !== J.only) return ''; comps.push([id, +a, +d]); return `<iframe id="f-${id}" src="/comp/${id}?${Math.random()}" style="position:absolute;left:${-SH.x}px;top:${-SH.y}px;width:${SH.w}px;height:${SH.h}px;border:0;z-index:${z}"></iframe>`; })
    .replace(/html,body\{width:\d+px;height:\d+px/, `html,body{width:${VW}px;height:${VH + MARK}px`)
    .replace('<script src="assets/gsap.min.js"></script>', '<script src="assets/gsap.min.js"></script><script>window.__timelines={}</script>')
    .replace('</body>', () => `${J.clear ? '<style>html,body{background:transparent!important}' + (J.only ? '#bg,#panel,#over{display:none!important}' : '') + '</style>' : ''}<div style="position:absolute;left:0;top:${VH}px;width:${VW}px;height:${MARK}px;background:#000;z-index:99"></div><div id="bits" style="position:absolute;left:0;top:0;z-index:100">${bits}</div><script>(${runner})(${JSON.stringify({ comps, fps, video, still })})</script></body>`);
}
const comp = (id) => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><base href="/"><style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:${SH.w}px;height:${SH.h}px;overflow:hidden;background:transparent}${J.css || ''}</style><script src="/assets/gsap.min.js"></script><script>window.__timelines={}</script></head><body>${fs.readFileSync(path.join(P, 'compositions', id + '.html'), 'utf8').replace(/^\s*<template>/, '').replace(/<\/template>\s*$/, '')}</body></html>`;

/** 这一段在页面里跑 */
function runner({ comps, fps, video, still }) {
  const bits = [...document.querySelectorAll('#bits i')], cv = document.getElementById('mainv'), cx = cv?.getContext('2d', { alpha: false });
  const F = comps.map(([id, a, d]) => ({ id, a, d, el: document.getElementById('f-' + id) }));
  let last = [], dec = null, got = new Map(), fed = 0, low = 0, err = null, wake = () => {}, run = 0;
  window.kbAck = -1; window.kbF = F;
  const kOf = (n) => (video ? Math.floor((n / fps - video.start) * fps + 0.001) : -1);
  function open() {
    dec = new VideoDecoder({ output: (f) => { got.set(Math.round(f.timestamp * fps / 1e6), f); wake(); }, error: (e) => { err = e; wake(); } });
    dec.configure({ codec: video.codec, codedWidth: video.w, codedHeight: video.h, description: new Uint8Array(video.desc), hardwareAcceleration: 'prefer-software' }); // 显卡解码在看不见的窗口里会卡死
  }
  async function feed() { // 一次喂一个关键帧段；pk：[大小, 是否关键帧, 显示序号]
    const a = fed; let b = a, o = 0; do b++; while (b < video.pk.length && !video.pk[b][1]);
    const buf = await (await fetch(`/v?a=${a}&b=${b}`)).arrayBuffer();
    for (let k = a; k < b; k++) { const p = video.pk[k]; dec.decode(new EncodedVideoChunk({ type: p[1] ? 'key' : 'delta', timestamp: Math.round(p[2] * 1e6 / fps), data: new Uint8Array(buf, o, p[0]) })); o += p[0]; }
    fed = b; if (fed >= video.pk.length) dec.flush().catch(() => {});
  }
  async function frame(k) { // 解出来的画面留到外面确认收到为止，补画时不用重新解码
    if (!dec || k < low || k > fed + 90) { for (const f of got.values()) f.close(); got.clear(); if (dec) dec.close(); open(); let s = k; while (!video.pk[s][1]) s--; fed = low = s; }
    while (!got.has(k)) {
      if (err) throw err;
      if (fed < video.pk.length && fed <= k + 40) await feed(); else await new Promise((r) => { wake = r; setTimeout(r, 200); });
    }
    const keep = Math.min(k, kOf(window.kbAck)); for (const [n, x] of got) if (n < keep) { x.close(); got.delete(n); } low = Math.max(low, keep);
    return got.get(k);
  }
  function seek(t) {
    window.__timelines.main.totalTime(t);
    for (const f of F) { const on = t >= f.a - 1e-6 && t < f.a + f.d - 1e-6; if (on !== f.on) { f.on = on; f.el.style.visibility = on ? '' : 'hidden'; } if (on) f.tl.totalTime(t - f.a); }
  }
  function put(n, f) {
    const k = kOf(n); if (f) cx.drawImage(f, 0, 0, cv.width, cv.height); if (video) cv.style.visibility = k >= 0 && k < video.n ? '' : 'hidden';
    seek((n % 5e5) / fps); // 截图时同一时刻要画两次，加 5e5 区分帧号
    for (let i = 0; i < bits.length; i++) { const v = (n + 1) >> i & 1; if (last[i] !== v) { last[i] = v; bits[i].style.background = v ? '#fff' : '#000'; } }
  }
  /** 从第 a 帧画到 b；最多比外面收到的多画 ahead 帧 */
  window.kbRun = async (a, b, ahead) => {
    const me = ++run; window.kbAck = a - 1;
    for (let n = a; n < b && me === run; n++) {
      const k = kOf(n), f = k >= 0 && k < video.n ? await frame(k) : null;
      do await new Promise(requestAnimationFrame); while (n > window.kbAck + ahead && me === run);
      if (me === run) put(n, f);
    }
  };
  window.kbReady = (async () => {
    await Promise.all(F.map((f) => new Promise((r) => { const t = () => (f.el.contentWindow?.__timelines?.[f.id] && f.el.contentDocument.readyState === 'complete' ? r() : setTimeout(t, 10)); t(); })));
    for (const f of F) f.tl = f.el.contentWindow.__timelines[f.id];
    if (still) { const im = new Image(); im.src = '/still?' + Math.random(); await im.decode(); cx.drawImage(im, 0, 0, cv.width, cv.height); }
    await Promise.all([document, ...F.map((f) => f.el.contentDocument)].map(async (d) => { await Promise.all([...d.fonts].map((x) => x.load().catch(() => {}))); await d.fonts.ready; }));
  })();
  /** 每块画面的“指纹”：块开头的画面状态 + 块里会动的东西。指纹一样，画出来就一样 */
  window.kbKeys = async (chunks) => {
    const strip = (s) => s.replace(/ id="[a-z]+-[a-z]?\d+"/g, ''), r = (x) => Math.round(x * 1000) / 1000, out = [];
    const hex = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
    const css = [document, ...F.map((f) => f.el.contentDocument)].map((d) => [...d.querySelectorAll('style')].map((x) => x.textContent).join());
    const kc = (e, w) => { const k = e.closest('.kc'); return k ? w.getComputedStyle(k).getPropertyValue('--n') : ''; }; // 手账的便利贴颜色按第几张排，元素本身看不出来
    const seen = (el, w) => { // 只记看得见的部分
      const o = []; const go = (e) => { if (w.getComputedStyle(e).visibility === 'hidden' && !e.querySelector('[style*="visible"]')) return; if (!e.children.length || e.tagName === 'svg') return o.push(strip(e.outerHTML)); o.push(strip(e.cloneNode(false).outerHTML), kc(e, w)); for (const c of e.childNodes) c.nodeType === 1 ? go(c) : o.push(c.nodeValue); }; go(el); return o.join('');
    };
    for (const [a, b] of chunks) {
      const t0 = a / fps, t1 = b / fps, S = []; seek(t0);
      const add = (tl, l0, l1, w) => { for (const x of tl.getChildren(true, true, false)) { const s = x.startTime() + (x.parent === tl ? 0 : x.parent.startTime()), e = s + x.totalDuration(); if (s >= l1 || e < l0 - 1e-3) continue; const T = x.targets().filter((q) => q instanceof w.Element); S.push(r(s - l0), r(x.totalDuration()), JSON.stringify(x.vars, (k, v) => (typeof v === 'function' ? String(v) : v && v.nodeType ? 0 : k === 'parent' ? undefined : v)), T.map((q) => (q.id === 'cam' || q.id === 'panel' ? q.id : strip(q.outerHTML) + kc(q, w))).join()); } };
      S.push(css[0], document.getElementById('cam').style.cssText, document.getElementById('panel').style.cssText, document.getElementById('over')?.style.cssText); add(window.__timelines.main, t0, t1, window);
      F.forEach((f, i) => {
        if (t1 <= f.a || t0 >= f.a + f.d) return; const w = f.el.contentWindow, l0 = t0 - f.a, l1 = t1 - f.a; S.push(f.id, css[i + 1], seen(f.el.contentDocument.getElementById('root'), w)); add(f.tl, l0, l1, w);
        if (f.id === 'ip') S.push(r(t0), w.eval(`JSON.stringify([SPEECH.filter((x)=>x[1]>${l0 - 6}&&x[0]<${l1 + 6}),ACTS.filter((x)=>x[0]>${l0 - 9}&&x[0]<${l1 + 9})])`)); // 小人的动作跟绝对时间走
      });
      out.push(await hex(S.join('\n')));
    }
    return out;
  };
}

/** 读出画面底边写的帧号 */
const numOf = (b) => { const y = PH + Math.floor((MARK * SC) / 2); let n = -1; for (let i = 0; i < BITS; i++) if (b[(y * PW + Math.floor((i + 0.5) * CELL * SC)) * 4] > 127) n += 1 << i; return n; };
/** 最慢也最稳的办法：画一帧截一张图 */
async function snapRun(wc, a, b, fn) {
  const D = wc.debugger; if (!D.isAttached()) { D.attach('1.3'); if (J.clear) await D.sendCommand('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); }
  for (let n = a; n < b; n++) for (let k = 0; ; k++) {
    if (k > 20) throw new Error(`第 ${n} 帧截不出来`); await wc.executeJavaScript(`kbRun(${n},${n + 1},4)`);
    const im = nativeImage.createFromBuffer(Buffer.from((await D.sendCommand('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data, 'base64')), s = im.getSize(1), q = s.width === PW && s.height >= PH + 4 && !FAIL.includes('draw') ? im.toBitmap() : null;
    if (q && numOf(q) === n) { alive = Date.now(); await fn(q.subarray(0, PW * PH * 4), n); break; }
    await new Promise((r) => setTimeout(r, 30 * k));
  }
}
/** 开一个窗口，返回 { wc, grab(a, b, 每帧回调) } */
async function openWin() {
  const win = new BrowserWindow({ show: false, width: PW, height: PH + Math.ceil(MARK * SC), useContentSize: true, transparent: !!J.clear, backgroundColor: J.clear ? '#00000000' : '#000', webPreferences: { offscreen: true, zoomFactor: SC, backgroundThrottling: false, contextIsolation: false } });
  const wc = win.webContents; wc.setFrameRate(240); let want = -1, end = 0, late = 0, put = () => {};
  wc.on('console-message', (e) => { if (e.level === 'error') process.stderr.write('页面：' + e.message + '\n'); });
  wc.on('render-process-gone', (_, d) => die(new Error('画面进程退出：' + d.reason)));
  const go = () => { late = 0; wc.executeJavaScript(`void kbRun(${want},${end},4)`).catch(die); };
  wc.on('paint', (_, __, img) => {
    if (want < 0) return; if (FAIL.includes('paint') || (FAIL.includes('gpu') && !J.cpu)) return; const s = img.getSize(1); if (s.width !== PW || s.height < PH + 4) return;
    const b = img.toBitmap(), n = numOf(b);
    if (n === want) { late = 0; want = n + 1 < end ? n + 1 : -1; put(b.subarray(0, PW * PH * 4), n); } else if (n > want) go(); // 漏了一帧：从漏掉的那帧重画
  });
  return {
    wc, close: () => win.destroy(),
    load: async () => { await wc.loadURL('kb://r/?' + Date.now()); await wc.executeJavaScript('window.kbReady'); },
    grab: J.snap ? (a, b, fn) => snapRun(wc, a, b, fn) : (a, b, fn) => new Promise((ok, no) => {
      let stuck = 0; const t = setInterval(() => { if (want < 0) return; if (++late < 3 + stuck) return wc.invalidate(); if (++stuck > 8) { clearInterval(t); no(new Error(`第 ${want} 帧画不出来`)); } else go(); }, 500);
      put = (buf, n) => { stuck = 0; alive = Date.now(); const more = fn(buf, n), ack = () => wc.executeJavaScript(`void(kbAck=${n})`).catch(die); if (more) more.then(ack); else ack(); if (want < 0) { clearInterval(t); ok(more); } };
      want = a; end = b; go();
    }),
  };
}

async function doChunks() {
  if (J.video) { Object.assign(J.video, openVideo(J.video.file)); J.vpos = J.video.pk.map((p) => p[0]); video = { ...J.video, file: undefined, pk: J.video.pk.map((p) => p.slice(1)) }; }
  const w = await openWin(); await w.load();
  const raw = await w.wc.executeJavaScript(`kbKeys(${JSON.stringify(J.chunks)})`), { createHash } = require('node:crypto');
  const keys = raw.map((k, n) => createHash('sha256').update([k, J.salt, J.src[n], J.chunks[n][1] - J.chunks[n][0]].join('|')).digest('hex').slice(0, 32)), file = (k) => path.join(J.cache, k + '.h264');
  const miss = keys.map((k, n) => n).filter((n) => !fs.existsSync(file(keys[n])) && keys.indexOf(keys[n]) === n), len = (n) => J.chunks[n][1] - J.chunks[n][0], total = miss.reduce((s, n) => s + len(n), 0);
  // 几个进程分活：按帧数平均切成 of 份，这个进程做第 part 份
  const mine = []; { let s = 0; for (const n of miss) { if (Math.min(J.of - 1, Math.floor((s / total) * J.of)) === J.part) mine.push(n); s += len(n); } }
  const runs = []; for (const n of mine) { const r = runs[runs.length - 1]; if (r && r[r.length - 1] === n - 1 && r.length < 40) r.push(n); else runs.push([n]); }
  const all = mine.reduce((s, n) => s + len(n), 0); let done = 0; say(`F 0/${all}`);
  for (const [k, r] of runs.entries()) {
    const a = J.chunks[r[0]][0], b = J.chunks[r[r.length - 1]][1], cuts = r.slice(1).map((n) => J.chunks[n][0] - a), pat = `t${J.part}-${k}-`;
    const ff = spawn(J.ff, ['-hide_banner', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${PW}x${PH}`, '-r', String(fps), '-i', '-', ...J.enc, ...(FAIL.includes('nvenc') && J.enc.includes('h264_nvenc') ? ['-gpu', '99'] : []), ...(cuts.length ? ['-force_key_frames', cuts.map((c) => (c / fps).toFixed(4)).join(',')] : []), '-bsf:v', 'dump_extra=freq=keyframe', '-f', 'segment', '-segment_format', 'h264', '-segment_frames', cuts.join(',') || '999999999', path.join(J.cache, pat + '%d.h264')], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
    let log = ''; ff.stderr.on('data', (x) => { log += x; }); ff.stdin.on('error', () => {});
    const fin = new Promise((ok, no) => { ff.on('error', no); ff.on('close', (c) => (c ? no(new Error('编码失败：' + log.slice(-600))) : ok())); });
    await Promise.race([fin.then(() => { throw new Error('编码器提前退出'); }), w.grab(a, b, (buf) => { if (++done % 10 === 0 || done === all) say(`F ${done}/${all}`); if (!ff.stdin.write(buf)) return new Promise((ok) => ff.stdin.once('drain', ok)); })]);
    ff.stdin.end(); await fin;
    r.forEach((n, i) => fs.renameSync(path.join(J.cache, `${pat}${i}.h264`), file(keys[n])));
  }
  return { keys, drawn: all };
}

/** 一段直接出一个文件（带透明的小人动画） */
async function doSingle() {
  const w = await openWin(), { a, b, out, enc } = J.single; await w.load(); let log = '', done = 0;
  const ff = spawn(J.ff, ['-hide_banner', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${PW}x${PH}`, '-r', String(fps), '-i', '-', ...enc, out], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] }); ff.stderr.on('data', (x) => { log += x; }); ff.stdin.on('error', () => {});
  const fin = new Promise((ok, no) => { ff.on('error', no); ff.on('close', (c) => (c ? no(new Error('编码失败：' + log.slice(-600))) : ok())); });
  await Promise.race([fin.then(() => { throw new Error('编码器提前退出'); }), w.grab(a, b, (buf) => { if (++done % 10 === 0) say(`F ${done}/${b - a}`); if (!ff.stdin.write(buf)) return new Promise((ok) => ff.stdin.once('drain', ok)); })]);
  ff.stdin.end(); await fin; return {};
}

async function doShots() { // list: [{ proj, still:{file,w,h}, t, js, clip:{x,y,w,h}, out }]
  const w = await openWin(), res = []; let cur = '';
  for (const s of J.shots) {
    const id = JSON.stringify([s.proj, s.still]); if (id !== cur) { P = s.proj; still = s.still || null; await w.load(); cur = id; }
    const n = Math.round(s.t * fps); let v = null, clip = s.clip;
    if (s.js) { await w.wc.executeJavaScript(`void kbRun(${n},${n + 1},4)`); await w.grab(n, n + 1, () => {}); v = await w.wc.executeJavaScript(s.js); if (v?.clip) clip = v.clip; }
    if (s.out) await w.grab(n + (s.js ? 5e5 : 0), n + (s.js ? 5e5 : 0) + 1, (b) => { let im = nativeImage.createFromBitmap(Buffer.from(b), { width: PW, height: PH }); if (clip) im = im.crop(clip); if (J.clear && v) { const q = im.toBitmap(); v.blank = true; for (let i = 3; i < q.length; i += 16) if (q[i] > 6) { v.blank = false; break; } } fs.writeFileSync(s.out, s.out.endsWith('.jpg') ? im.toJPEG(88) : im.toPNG()); });
    res.push(v);
  }
  return { res };
}

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  protocol.handle('kb', (q) => {
    const u = new URL(q.url), p = decodeURIComponent(u.pathname);
    if (p === '/') return html(page());
    if (p === '/still') return new Response(fs.readFileSync(still.file));
    if (p === '/v') { const a = +u.searchParams.get('a'), b = +u.searchParams.get('b'), out = []; for (let k = a; k < b; k++) { const x = Buffer.alloc(video.pk[k][0]); fs.readSync(vfd, x, 0, x.length, J.vpos[k]); out.push(x); } return new Response(Buffer.concat(out)); }
    if (/^\/comp\/\w+$/.test(p)) return html(comp(p.slice(6)));
    const f = path.join(P, p); if (!f.startsWith(path.resolve(P)) || !fs.existsSync(f)) return new Response('', { status: 404 });
    return new Response(fs.readFileSync(f), { headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } });
  });
  const r = J.shots ? await doShots() : J.single ? await doSingle() : await doChunks();
  fs.writeFileSync(J.out, JSON.stringify(r)); bye();
}).catch(die);
