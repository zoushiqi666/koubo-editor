// 剪映草稿用的底图和文字位置：直接从真实画面里截图、量位置，所以哪套样式都和预览一致
import fs from 'node:fs';
import path from 'node:path';
import { drawShots, spawnDraw, procs } from './render.mjs';
import { r3, camAt, modeAt, shown, capFs } from './core.mjs';

/** 在页面里跑：只留 keep 指定的元素，把 texts 里的文字量好位置后藏起来，返回 { clip, texts } */
function pick(o) {
  const F = window.kbF, main = document, f = F.find((x) => x.id === o.layer), doc = f ? f.el.contentDocument : main;
  (window.kbUndo || []).forEach((u) => u()); const undo = window.kbUndo = [];
  const css = (d, t) => { const s = d.createElement('style'); s.textContent = t; d.head.append(s); undo.push(() => s.remove()); };
  const off = (k) => css(main, `#f-${k.id}{visibility:hidden!important}`); // 用样式表藏，不动图层自己的开关
  if (o.frame) { // 底图：画面框挖空，去掉会变的东西，留下装饰
    const p = main.getElementById('panel'), c = getComputedStyle(p), b = parseFloat(c.borderLeftWidth) || 0, bt = parseFloat(c.borderTopWidth) || 0, x = p.offsetLeft + b, y = p.offsetTop + bt, w = p.clientWidth, h = p.clientHeight, r = Math.max(0, (parseFloat(c.borderTopLeftRadius) || 0) - b);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><path fill-rule="evenodd" d="M0 0H1920V1080H0ZM${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z"/></svg>`;
    css(main, `#bg{-webkit-mask:url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0/1920px 1080px no-repeat}#panel{background:transparent!important}#cam{visibility:hidden!important}`);
    for (const k of F) if (k.id === 'ip') off(k); else css(k.el.contentDocument, '.cg,.cg *,#side-chbox,#side-chbox *,.kc,.kc *,.tr,.tr *,.pp,.pp *{visibility:hidden!important}');
    return { clip: null };
  }
  if (o.css) css(doc, o.css);
  css(main, '#bg,#panel,#panel *,#over,#over *{visibility:hidden!important}'); for (const k of F) if (k !== f) off(k);
  if (o.keep) css(doc, `#root *{visibility:hidden!important}${o.keep}{visibility:visible!important}`); if (o.hide) css(doc, `${o.hide}{visibility:hidden!important}`);
  const hex = (c) => { const m = c.match(/[\d.]+/g).map(Number); if (c.startsWith('color(')) for (let i = 0; i < 3; i++) m[i] *= 255; // color-mix 算出来的颜色是 0~1
    return ['#' + m.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase(), m[3] ?? 1]; }, out = {};
  for (const [k, sel] of Object.entries(o.texts || {})) {
    const e = doc.querySelector(sel); if (!e || !e.textContent.trim()) continue; const g = doc.createRange(); g.selectNodeContents(e); let r = g.getBoundingClientRect(), str = e.textContent.trim(); if (!r.width) continue;
    const i = e.querySelector('i'), ir = i?.getBoundingClientRect(); if (ir && k === 'no' && (!ir.width || ir.top - r.top > 8)) { g.selectNodeContents(e.firstChild); r = g.getBoundingClientRect(); str = e.firstChild.textContent.trim(); } // “共 3 章”藏起来或另起一行时，只写“第 01 章”
    const c = doc.defaultView.getComputedStyle(e), em = e.querySelector('em'), bg = hex(c.backgroundColor);
    const tops = [...g.getClientRects()].filter((q) => q.width).map((q) => q.bottom).sort((p, q) => p - q), rows = tops.filter((v, n) => !n || v - tops[n - 1] > parseFloat(c.fontSize) * 0.6).length;
    out[k] = { w: r.width, rows, x: r.left + r.width / 2, y: r.top + r.height / 2, bw: e.clientWidth, str, left: doc.defaultView.getComputedStyle(e.parentElement).justifyContent === 'flex-start' ? r.left : null, size: parseFloat(c.fontSize), color: hex(c.color)[0], bold: +c.fontWeight >= 600, hl: em ? hex(doc.defaultView.getComputedStyle(em).color)[0] : null, bg: bg[1] > 0.05 ? { color: bg[0], alpha: bg[1], r: parseFloat(c.borderRadius) || 0 } : null };
  }
  for (const k of o.texts ? Object.values(o.texts) : []) { const root = doc.querySelector(k); if (!root) continue; const it = doc.createTreeWalker(root, 4), L = new Set(); while (it.nextNode()) L.add(it.currentNode.parentElement); for (const e of L) { const w = e.getAttribute('style'); undo.push(() => (w === null ? e.removeAttribute('style') : e.setAttribute('style', w))); for (const q of ['color', '-webkit-text-stroke-color', 'text-decoration-color']) e.style.setProperty(q, 'transparent', 'important'); e.style.setProperty('text-shadow', 'none', 'important'); } }
  let clip = null; if (o.box) { const r = o.box.split(',').map((s) => doc.querySelector(s).getBoundingClientRect()).find((v) => v.width) || { left: 0, top: 0, right: 0, bottom: 0 }, p = o.pad ?? 48, x = Math.max(0, Math.floor(r.left - p)), y = Math.max(0, Math.floor(r.top - p)); clip = { x, y, width: Math.min(1920, Math.ceil(r.right + p)) - x, height: Math.min(1080, Math.ceil(r.bottom + p)) - y }; }
  return { clip, texts: out };
}

/** 截出草稿要的全部底图；返回 { img: { 名字: { file, x, y, w, h } }, tx: { 名字: { 文字键: 位置大小颜色 } } } */
export async function draftArt(api, { proj, dir, T, eng }) {
  const IN = T.INTRO, M = T.MAIN, caps = eng.captions, P = eng.plan, st = (o) => caps[o.at - 1].start + (o.dt || 0), has = (k) => T.comps.includes(k), L = [], names = [];
  const add = (name, t, o, img = true) => { names.push([name, img]); L.push({ proj, t: r3(Math.max(0, Math.min(T.TOTAL - 0.05, t))), js: `(${pick})(${JSON.stringify(o)})`, out: img ? path.join(dir, name + '.png') : null }); }, mid = (a, b, d = 1.3) => a + Math.min(d, (b - a) * 0.6);
  // 底图：录屏在旁边时一张；铺满但四周有留边时再一张
  const cam = T.cam, rest = (m) => { const v = [cam.init, ...cam.moves].find((x) => x.m === m); if (!v) return null; for (let t = Math.min(1, M / 2), n = 0; n < 2; t = 0, n++) for (; t < M; t += 0.25) { const c = camAt(cam, t); if (modeAt(cam, t) === m && c.W === v.W && c.H === v.H) return { t, v }; } return null; };
  const r0 = rest('side'), r1 = rest('wide'); if (r0) add('frame', IN + r0.t, { frame: true }); if (r1 && (r1.v.W < 1918 || r1.v.H < 1078)) add('framew', IN + r1.t, { frame: true });
  const each = (starts, a, b, f) => { const seen = new Set(); for (const [x, y, m] of shown(cam, starts, M, a, b)) if (!seen.has(m)) { seen.add(m); f(m === 'side' ? '' : 'w', x, y); } }; // 铺满时浮着的样子和平时不一样，各截一张
  if (has('side')) {
    const cs = P.chapters.map((c, n) => (n ? Math.max(0, st(c) - 0.2) : 0)), ks = P.cards.map((k) => st(k) + 0.15);
    P.chapters.forEach((c, n) => each(cs.map((t) => r3(t + 2.6)), cs[n], cs[n + 1] ?? M, (w, a, b) => add('chap' + n + w, IN + a + Math.min(3.3, (b - a) * 0.9), { layer: 'side', keep: `#side-chbox,#ch-${n},#ch-${n} *`, box: `#side-chbox,#ch-${n}`, texts: { no: `#ch-${n} .chn`, title: `#ch-${n} .cht`, sub: `#ch-${n} .chs` } })));
    P.cards.forEach((k, n) => each(ks, ks[n], Math.min(ks[n + 1] ?? M, ks[n] + (k.dur || T.cardDur || 1e9)), (w, a, b) => add('card' + n + w, IN + mid(a, b), { layer: 'side', keep: `#kc-${n},#kc-${n} *`, box: '#kc-' + n, texts: { title: `#kc-${n} .kt`, sub: `#kc-${n} .ks` } })));
  }
  P.chapters.forEach((c, n) => add('wipe' + n, IN + (n ? Math.max(0, st(c) - 0.35) : 0) + 1.5, { layer: 'pops', keep: `#tr-${n},#tr-${n} *`, box: '#tr-' + n, pad: 0, texts: { no: `#tr-${n} .trn`, title: `#tr-${n} .trt`, sub: `#tr-${n} .trs` } }));
  P.pops.forEach((q, n) => add('pop' + n, IN + st(q) + 1.6, { layer: 'pops', keep: `#pp-${n},#pp-${n} *`, box: '#pp-' + n, pad: 0, texts: { a: `#pp-${n} .pa`, b: `#pp-${n} .pb` } }));
  if (has('captions') && caps.length) { const RX = (eng.config.highlight || []).filter(Boolean), one = (name, L) => { const c = L.find((x) => x.end - x.start > 0.4 && RX.some((h) => x.text.includes(h))) || L[0]; if (c) add(name, IN + (c.start + c.end) / 2, { layer: 'captions', texts: { text: `#cap-${c.id} span` } }, false); }, at = (c) => !capFs(cam, c.start - 0.04, c.end); one('cap', caps.filter(at)); one('capfs', caps.filter((c) => !at(c))); }
  if (has('intro')) {
    const ts = T.HOOK_LEAD + T.hookDur, H = eng.config.hook, hook = T.hookDur && H.from ? caps.filter((c) => c.i >= H.from && c.i <= H.to) : [];
    add('intro', Math.max(0, IN - 0.7), { layer: 'intro', hide: '.hl,.hl *,#in-q,#in-title,#in-title *' });
    if (hook.length) add('hookbg', Math.max(0, ts - 0.4), { layer: 'intro', hide: '.hl,.hl *,#in-q,#in-title,#in-title *' }); // 有的样式到标题才出现红条之类的装饰
    add('title', Math.max(0, IN - 0.7), { layer: 'intro', keep: '#in-title,#in-title *', hide: '#in-title .c i', texts: { a: '#in-title .a', b: '#in-title .b', c: '#in-title .c', i: '#in-title .c i', d: '#in-title .d' } });
    hook.forEach((c, n) => { const a = T.HOOK_LEAD + c.start - T.hookSrc, b = n + 1 < hook.length ? T.HOOK_LEAD + hook[n + 1].start - T.hookSrc : ts; add('hook' + n, mid(a, b, 0.8), { layer: 'intro', texts: { text: `#hk-${n} span`, q: '#in-q' } }, false); });
  }
  if (has('outro')) add('outro', T.TOTAL - 0.4, { layer: 'outro', texts: Object.fromEntries([['h', '#ou-h'], ['task', '#ou-task'], ['end', '#ou-end'], ...[0, 1, 2, 3].flatMap((n) => [[`a${n}`, `#ou-r${n} .ra`], [`b${n}`, `#ou-r${n} .rb`]])]) });
  if (has('ip')) P.bubbles.forEach((b, n) => add('bub' + n, IN + st(b) + 1.5, { layer: 'ip', keep: `#bub-${n},#bub-${n} *`, box: '#bub-' + n, texts: { text: `#bub-${n} span` } }));
  if (has('ip')) add('ipbox', IN + 1, { layer: 'ip', box: '#ip-wrap', pad: 0, css: '#ip-wrap{transform:none!important}' }, false); // 字卡在左时小人要挪到左边，挪动交给草稿
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const R = await drawShots(api, path.join(dir, '..', 'draw'), 'art', L, { clear: true, still: undefined }), img = {}, tx = {};
  names.forEach(([n, i], k) => { const c = R[k].clip || { x: 0, y: 0, width: 1920, height: 1080 }; tx[n] = R[k].texts || {}; if (i && !R[k].blank) img[n] = { file: L[k].out, x: c.x, y: c.y, w: c.width, h: c.height, cw: c.width, ch: c.height }; else if (n === 'ipbox') tx.ipbox = c; });
  return { img, tx };
}

/** 小人动画，带透明的 mov；box 是小人所在的那一块 */
export async function ipMovie(api, { ff, proj, dir, box, T, out, cpu, tick }) {
  const x = box.x - 20, y = box.y - 12, w = Math.min(1920 - x, box.width + 40) & ~1, h = Math.min(1080 - y, box.height + 20) & ~1, N = Math.round(T.TOTAL * 30), of = Math.min(procs(), Math.ceil(N / 300)), done = Array(of).fill(0);
  const F = done.map((_, k) => path.join(dir, `ip-${k}.mov`)), at = (k) => Math.round((N * k) / of); fs.mkdirSync(dir, { recursive: true });
  await Promise.all(F.map((f, k) => spawnDraw(api, dir, 'ip' + k, { proj, fps: 30, w, h, shift: { x, y, w: 1920, h: 1080 }, clear: true, cpu, css: '.bub{display:none!important}#ip-wrap{transform:none!important}', only: 'ip', ff, single: { a: at(k), b: at(k + 1), out: f, enc: ['-vf', 'format=gbrap,unpremultiply=inplace=1,format=yuva444p10le', '-c:v', 'prores_ks', '-profile:v', '4444', '-alpha_bits', '16', '-qscale:v', '11', '-vendor', 'apl0'] } }, (a) => { done[k] = a; tick?.(done.reduce((s, v) => s + v, 0) / N); })));
  const lst = path.join(dir, 'ip.txt'); fs.writeFileSync(lst, F.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
  await api.ff(['-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', out]); for (const f of [...F, lst]) fs.rmSync(f, { force: true });
  return { file: out, x, y, w, h, dur: N / 30 };
}
