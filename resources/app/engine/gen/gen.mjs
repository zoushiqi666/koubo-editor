#!/usr/bin/env node
// 第 5 步：生成 HyperFrames 工程（index.html + compositions/*.html）
// 用法：node gen/gen.mjs <作品目录>
// 读：config.json、work/captions.json、work/segments.json、work/layout.json、work/plan.json、work/auto_zooms.json（可选）
import fs from 'node:fs';
import path from 'node:path';

import { icon } from './icons.mjs';
import { loadSkin } from './skins/index.mjs';
import { pickSfx } from './sfx.mjs';
import { stageOf, modeAt, floats, capFs } from '../../src/core.mjs';

const DIR = path.resolve(process.argv[2] || '.');
const rd = (p, d) => { const f = path.join(DIR, p); if (!fs.existsSync(f)) { if (d !== undefined) return d; console.error('缺少 ' + f); process.exit(1); } return JSON.parse(fs.readFileSync(f, 'utf8')); };
const cfg = rd('config.json');
const caps = rd('work/captions.json');
const MAIN = rd('work/segments.json').duration;
const lay = rd('work/layout.json');
const plan = rd('work/plan.json', { chapters: [], cards: [], pops: [], bubbles: [], acts: [], zooms: [] });
const autoZ = cfg.follow === false ? [] : rd('work/auto_zooms.json', []);
const P = path.join(DIR, 'proj');
const K = await loadSkin(cfg.skin); // 成片样式：配色、版式、CSS、动效都在 skins/<样式>.mjs
const C = Object.assign({}, K.colors, cfg.theme || {});

const byIdx = new Map(caps.map((c) => [c.i, c]));
const at = (i) => { for (let k = i; k < i + 60; k++) if (byIdx.has(k)) return byIdx.get(k).start; throw new Error(`plan.json 里的句子序号 ${i} 附近找不到保留的字幕（可能整段被删了）`); };
const atd = (o) => at(o.at) + (o.dt || 0); // dt：在软件里拖动后的微调秒数
const r3 = (x) => Math.round(x * 1000) / 1000;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ok = (s) => s && !/^（AI 填/.test(s);

// ---------- 片头钩子 ----------
const S0 = Object.assign({ captionSize: 46, captionDy: 0, side: true, intro: true, outro: true, sfx: true }, cfg.style || {});
const H = cfg.hook || {};
const hook = (S0.intro !== false && H.from && H.to) ? caps.filter((c) => c.i >= H.from && c.i <= H.to) : [];
const HOOK_LEAD = 0.5;
const hookSrc = hook.length ? hook[0].start - 0.12 : 0;
const hookNext = hook.length ? caps[caps.indexOf(hook[hook.length - 1]) + 1] : null; // 结尾留 0.35 秒，但别带进下一句的第一个字
const hookDur = hook.length ? r3(Math.min(hook[hook.length - 1].end + 0.35, hookNext ? hookNext.start : Infinity) - hookSrc) : 0;
const TITLE_DUR = 3.6;
const INTRO = S0.intro ? r3(HOOK_LEAD + hookDur + TITLE_DUR) : 0;
const OUTRO = S0.outro ? 12 : 0;
const TOTAL = r3(INTRO + MAIN + OUTRO);
const T = (i) => r3(INTRO + at(i));
const Td = (o) => r3(INTRO + atd(o));

// ---------- 版式：左边画框，右边侧栏 ----------
const LAY = S0.layout || 'right', FLIP = LAY === 'left' || (S0.flip === true && (LAY === 'full' || LAY === 'auto')); // 字卡在左边：画框和侧栏左右对调
const SW = 410, SX = FLIP ? 1920 - 1470 - SW : 1470, SY = 44;
const geo = (() => {
  let PX = 48, PW = S0.side ? 1394 : 1824, PH = Math.round(PW / lay.aspect);
  if (PH > 885) { PH = 885; PW = Math.round(885 * lay.aspect); }
  if (!S0.side) PX = Math.round((1920 - PW) / 2);
  const PY = PH < 750 ? Math.round((933 - PH) / 2 + 7) : 44; // 很宽的画面往下放一点，不贴顶
  const g = { PX, PY, PW, PH, CAPY: PY + PH + 23 };
  const o = { ...g, ...K.geo?.({ ...g, aspect: lay.aspect, side: S0.side }) }; if (FLIP && S0.side) o.PX = 1920 - o.PX - o.PW; return o;
})();
const { PX, PY, PW, PH } = geo;
const CAPY = geo.CAPY + S0.captionDy;
const FONT = `@font-face{font-family:'NotoSC';src:url('assets/fonts/NotoSansSC.ttf');font-weight:100 900;}` + (K.fonts || []).map(([n, f, w]) => `@font-face{font-family:'${n}';src:url('assets/fonts/${f}');font-weight:${w || 400};}`).join('');
const em = (s) => [...String(s)].reduce((w, ch) => w + (/[⺀-￿]/.test(ch) ? 1 : ch === ' ' ? 0.3 : 0.58), 0);
const fit = (s, maxW, maxF, minF = 22) => Math.max(minF, Math.min(maxF, Math.floor(maxW / Math.max(1, em(s)))));
const TERMS = (cfg.highlight || ['AI', 'API', 'RAG', 'Prompt', 'Agent', 'SKILL.md', 'Skill', 'Python', 'FastAPI', '前后端', '前端', '后端', '数据库', '大模型', '智能体', '提示词', '技能', '全栈', '多模态', '单模态', '原型设计', '蒸馏'])
  .filter(Boolean).sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const HL = TERMS.length ? new RegExp('(' + TERMS.join('|') + ')') : null;
const hl = (s) => (HL ? String(s ?? '').split(HL).map((t, i) => (i % 2 ? `<em>${esc(t)}</em>` : esc(t))).join('') : esc(s)); // 先切词再转义，不会把 &amp; 拆开

/** 交给样式文件的上下文；size：各种文字的 [最大宽度, 最大字号, 最小字号] */
const X = { C, PX, PY, PW, PH, CAPY, SX, SW, SY, S: S0, ip: cfg.ip !== 'none', chapters: (plan.chapters || []).length, em, fit, layout: LAY, flip: FLIP };
const SZ = { cap: [PW - 30, S0.captionSize], ouh: [1240, 76], cht: [350, 46], chs: [350, 28, 17], kt: [350, 50, 26], trt: [PW - 160, 92], pa: [Math.min(1080, PW - 120) - 80, 104], title: [1340, 136], hl: [1300, 92], big: [1300, 180], ...K.size?.(X) };
const sz = (k, s) => fit(s, ...SZ[k]);
/** 平时用 CSS 里的字号，放不下才缩小 */
const shrink = (k, s) => { const f = sz(k, s); return f < Math.floor(SZ[k][1]) ? ` style="font-size:${f}px"` : ''; };
const css = (k) => (K.css?.[k]?.(X) || '').trim(), deco = (k) => K.html?.[k]?.(X) || '', mo = (k, d) => (K.motion?.[k] || d).toString();

// ---------- 章节、字卡等（全部用字幕序号定位） ----------
const chapters = (plan.chapters || []).map((c, n) => ({ ...c, n }));
const cards = plan.cards || [], pops = plan.pops || [], bubbles = plan.bubbles || [], acts = plan.acts || [];

// ---------- 镜头和画框：什么时候推近、铺满、全屏（时间是正片秒数） ----------
const zoomList = (() => {
  const L = (plan.zooms || []).map((z) => { const t0 = at(z.from) - 0.1 + (z.dt0 || 0); return { ...z, t0, t1: Math.max(t0 + (z.dt1 === undefined ? 2.5 : 1), at(z.to) + 0.6 + (z.dt1 || 0)) }; });
  for (const z of autoZ) if (!L.some((q) => z.t0 < q.t1 + 0.9 && z.t1 > q.t0 - 0.9)) L.push(z); // 自动跟随（桌面录屏段）：只用在 AI 没安排放大镜头的时间
  return L.sort((a, b) => a.t0 - b.t0);
})();
const CAM = stageOf({ zooms: zoomList, wides: (LAY === 'auto' && plan.wides || []).map((w) => { const t0 = at(w.from) - 0.1 + (w.dt0 || 0); return [Math.max(0, t0), Math.max(t0 + 1, at(w.to) + 0.6 + (w.dt1 || 0))]; }), always: LAY === 'full', panel: { x: PX, y: PY, w: PW, h: PH }, out: lay.out });
const fs1 = (t) => (modeAt(CAM, t) === 'side' ? '' : ' fs');
/** 某个元素在 wide、full 里淡出，回到平时再淡入 */
const away = CAM.modes.reduce((L, [a, b, , di, dn]) => { const l = L[L.length - 1]; if (l && l[1] === a) { l[1] = b; l[3] = dn; } else L.push([a, b, di, dn]); return L; }, []);
const hideJs = (el, base = 0) => away.map(([a, b, di, dn]) => `    tl.to('${el}', { opacity: 0, duration: ${r3(Math.min(0.3, di))} }, ${r3(base + a)});` + (isFinite(b) && b < MAIN ? ` tl.to('${el}', { opacity: 1, duration: ${r3(Math.min(0.3, dn))} }, ${r3(base + b + Math.max(0, dn - 0.3))});` : '')).join('\n');

function captionsHtml() {
  const items = caps.map((c, n) => {
    const next = caps[n + 1];
    let end = c.end + 0.25;
    if (next && next.start - c.end < 0.7) end = next.start;
    if (next && end > next.start) end = next.start;
    return { ...c, s: r3(Math.max(0, c.start - 0.04)), e: r3(Math.max(c.start + 0.3, end)) };
  });
  return `<template>
  <style>
    ${FONT}
    #root{position:absolute;inset:0;font-family:'NotoSC',sans-serif;}
    .cg{position:absolute;left:${PX}px;width:${PW}px;top:${CAPY - 14}px;height:96px;display:flex;align-items:center;justify-content:center;opacity:0;visibility:hidden;}
    .cg span{font-size:${S0.captionSize}px;font-weight:800;color:${C.ink};letter-spacing:1px;white-space:nowrap;}
    .cg em{font-style:normal;color:${C.main};}
    .cg.fs{left:0;width:1920px;top:${Math.min(956, 956 + S0.captionDy)}px}
    .cg.fs span{background:color-mix(in srgb,${C.paper} 86%,transparent);padding:7px 30px 9px;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.22)}
    ${css('captions')}
  </style>
  <div id="root" data-composition-id="captions" data-width="1920" data-height="1080">${CAM.modes.length && deco('captions') ? `<div id="cap-deco">${deco('captions')}</div>` : deco('captions')}
${items.map((c) => `    <div class="cg${capFs(CAM, c.s, c.e) ? ' fs' : ''}" id="cap-${c.id}"><span${shrink('cap', c.text)}>${hl(c.text)}</span></div>`).join('\n')}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const cap = ${mo('cap', (tl, el, s, e) => tl.fromTo(el, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.12, ease: 'power2.out' }, s))};
    for (const [s, e, id] of ${JSON.stringify(items.map((c) => [c.s, c.e, 'cap-' + c.id]))}) {
      const el = '#' + id;
      tl.set(el, { visibility: 'visible' }, s);
      cap(tl, el, s, e);
      tl.to(el, { opacity: 0, duration: 0.08, ease: 'power2.in' }, e - 0.08);
      tl.set(el, { opacity: 0, visibility: 'hidden' }, e);
    }
${deco('captions') ? hideJs('#cap-deco') : ''}
    window.__timelines["captions"] = tl;
  </script>
</template>
`;
}

function sideHtml() {
  const N = chapters.length;
  const chs = chapters.map((c) => ({ ...c, t: r3(c.n === 0 ? 0 : atd(c) - 0.2) }));
  const ks = cards.map((k, n) => ({ ...k, n, t: r3(atd(k) + 0.15) }));
  const back = (t) => { const m = away.find(([, b]) => Math.abs(b - t) < 0.01); return m ? r3(t + Math.max(0, m[3] - 0.3)) : t; }; // 收回到平时：等画框快到位了侧栏再出来
  const fl = (el, starts) => floats(CAM, starts, MAIN).map(([t, on]) => (on ? `    tl.${starts.some((s) => Math.abs(s - t) < 0.01) ? `set('${el}', { opacity: 1 }` : `to('${el}', { opacity: 1, duration: 0.3 }`}, ${back(t)});` : t ? `    tl.to('${el}', { opacity: 0, duration: 0.3 }, ${t});` : `    tl.set('${el}', { opacity: 0 }, 0);`)).join('\n'); // 铺满时章节和字卡只浮一会儿
  const chJs = chs.map((c, n) => [c.t, n + 1 < chs.length ? chs[n + 1].t : MAIN, 'ch-' + c.n]);
  const kJs = ks.map((k, n) => [k.t, r3(Math.min(n + 1 < ks.length ? ks[n + 1].t : MAIN, k.t + (k.dur || K.cardDur || 1e9))), 'kc-' + k.n]);
  return `<template>
  <style>
    ${FONT}
    #root{position:absolute;inset:0;font-family:'NotoSC',sans-serif;}
    #side-chbox{position:absolute;left:${SX}px;top:${SY}px;width:${SW}px;height:186px;border-radius:22px;background:linear-gradient(135deg,${C.main2},${C.main});box-shadow:0 10px 28px rgba(0,0,0,.18);overflow:hidden;${N ? '' : 'display:none;'}}
    #side-chbox:after{content:'';position:absolute;right:-40px;top:-40px;width:160px;height:160px;border-radius:50%;background:rgba(255,255,255,.08);}
    .ch{position:absolute;inset:0;padding:22px 28px;color:#fff;opacity:0;visibility:hidden;}
    .chn{font-size:24px;font-weight:700;opacity:.9;letter-spacing:2px}
    .chn i{font-style:normal;opacity:.65;font-weight:500}
    .cht{font-weight:900;margin-top:6px;line-height:1.15;white-space:nowrap}
    .chs{font-size:28px;opacity:.88;margin-top:6px;font-weight:500;white-space:nowrap}
    .dots{position:absolute;left:28px;bottom:18px;display:flex;gap:6px}
    .dots b{width:${Math.max(8, Math.min(18, Math.floor(300 / Math.max(1, N)) - 6))}px;height:6px;border-radius:3px;background:rgba(255,255,255,.3)}
    .dots b.done{background:rgba(255,255,255,.7)}
    .dots b.cur{background:#fff;width:34px}
    #side-kbox{position:absolute;left:${SX}px;top:252px;width:${SW}px;height:336px;}
    .kc{position:absolute;inset:0;border-radius:22px;background:#fff;box-shadow:0 10px 30px rgba(0,0,0,.10);padding:28px 28px 24px 28px;opacity:0;visibility:hidden;border-left:10px solid ${C.main};}
    .kic{width:84px;height:84px;border-radius:24px;background:${C.main};color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,.18)}
    .klab{position:absolute;right:26px;top:30px;font-size:20px;font-weight:700;color:${C.main};letter-spacing:3px;opacity:.75}
    .kt{margin-top:22px;font-weight:900;color:${C.ink};line-height:1.2;white-space:nowrap}
    .ks{margin-top:12px;font-size:28px;color:#6B5A55;line-height:1.4;font-weight:500}
    ${css('side')}
  </style>
  <div id="root" data-composition-id="side" data-width="1920" data-height="1080">${deco('side')}
    <div id="side-chbox">
${chs.map((c) => `      <div class="ch" id="ch-${c.n}">
        <div class="chn" data-layout-ignore>第 ${String(c.n + 1).padStart(2, '0')} 章 <i>/ 共 ${N} 章</i></div>
        <div class="cht" style="font-size:${sz('cht', c.title)}px">${esc(c.title)}</div>
        <div class="chs" style="font-size:${sz('chs', c.sub)}px">${esc(c.sub)}</div>
        <div class="dots">${chs.map((d) => `<b class="${d.n < c.n ? 'done' : d.n === c.n ? 'cur' : ''}"></b>`).join('')}</div>
      </div>`).join('\n')}
    </div>
    <div id="side-kbox">
${ks.map((k) => `      <div class="kc" id="kc-${k.n}">
        <div class="kic">${icon(k.icon, 44, 2.2)}</div>
        <div class="klab" data-layout-ignore>关键词</div>
        <div class="kt" style="font-size:${sz('kt', k.title)}px">${esc(k.title)}</div>
        ${k.sub ? `<div class="ks">${esc(k.sub)}</div>` : ''}
      </div>`).join('\n')}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const ch = ${mo('ch', (tl, el, s, e) => tl.fromTo(el, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, s))};
    const card = ${mo('card', (tl, el, s, e) => {
      tl.fromTo(el, { opacity: 0, scale: 0.86, y: 18 }, { opacity: 1, scale: 1, y: 0, duration: 0.42, ease: 'back.out(1.7)' }, s);
      tl.fromTo(el + ' .kic', { rotation: -25, scale: 0.6 }, { rotation: 0, scale: 1, duration: 0.5, ease: 'back.out(2.2)' }, s + 0.08);
      tl.fromTo(el + ' .kt', { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.3, ease: 'power2.out' }, s + 0.14);
    })};
    for (const [s, e, id] of ${JSON.stringify(chJs)}) {
      const el = '#' + id;
      tl.set(el, { visibility: 'visible' }, s);
      ch(tl, el, s, e);
      if (e < ${MAIN}) { tl.to(el, { opacity: 0, y: -20, duration: 0.25, ease: 'power2.in' }, e - 0.25); tl.set(el, { visibility: 'hidden' }, e); }
    }
    for (const [s, e, id] of ${JSON.stringify(kJs)}) {
      const el = '#' + id;
      tl.set(el, { visibility: 'visible' }, s);
      card(tl, el, s, e);
      if (e < ${MAIN}) { tl.to(el, { opacity: 0, y: -16, duration: 0.2, ease: 'power2.in' }, e - 0.2); tl.set(el, { visibility: 'hidden' }, e); }
    }
${fl('#side-chbox', chs.map((c) => r3(c.t + 2.6)))}
${fl('#side-kbox', ks.map((k) => k.t))}
${CAM.modes.some(([, , m]) => m === 'wide') ? "    tl.set('#root', { attr: { class: 'sd' } }, 0);\n" : ''}${CAM.modes.filter(([, , m]) => m === 'wide').map(([a, b, , , dn]) => `    tl.set('#root', { attr: { class: 'ov' } }, ${a});${isFinite(b) ? ` tl.set('#root', { attr: { class: 'sd' } }, ${r3(b + dn * 0.6)});` : ''}`).join('\n')}
    window.__timelines["side"] = tl;
  </script>
</template>
`;
}

function popsHtml() {
  const chs = chapters.map((c) => ({ ...c, t: r3(c.n === 0 ? 0 : atd(c) - 0.35) }));
  const ps = pops.map((p, n) => ({ ...p, n, t: r3(atd(p) + 0.05) }));
  const cw = Math.min(1080, PW - 120);
  return `<template>
  <style>
    ${FONT}
    #root{position:absolute;inset:0;font-family:'NotoSC',sans-serif;}
    .tr,.pp{position:absolute;left:${PX}px;top:${PY}px;width:${PW}px;height:${PH}px;border-radius:20px;overflow:hidden;visibility:hidden;}
    .wipe{position:absolute;inset:0;background:linear-gradient(120deg,${C.main2},${C.main} 60%,${C.deep});transform-origin:0 50%;}
    .wipe:after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.05) 0 2px,transparent 2px 26px);}
    .trc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;}
    .trn{font-size:150px;font-weight:900;line-height:1;opacity:.95;letter-spacing:4px}
    .trt{font-weight:900;margin-top:14px;letter-spacing:4px;white-space:nowrap}
    .trs{font-size:40px;font-weight:500;margin-top:14px;opacity:.9;padding:8px 28px;border:2px solid rgba(255,255,255,.6);border-radius:40px;white-space:nowrap}
    .trs:empty,.pb:empty{display:none}
    .dim{position:absolute;inset:0;background:rgba(20,8,6,.42)}
    .pcard{position:absolute;left:50%;top:50%;width:${cw}px;margin-left:-${cw / 2}px;margin-top:-150px;height:300px;border-radius:30px;background:#fff;box-shadow:0 24px 60px rgba(0,0,0,.35);display:flex;flex-direction:column;align-items:center;justify-content:center;border-bottom:14px solid ${C.main};}
    .pa{font-weight:900;color:${C.main};letter-spacing:3px;white-space:nowrap}
    .pb{font-size:44px;font-weight:700;color:${C.ink};margin-top:10px;white-space:nowrap}
    ${css('pops')}${CAM.modes.length ? `
    .tr.fs,.pp.fs{left:0;top:0;width:1920px;height:1080px;border-radius:0}` : ''}
  </style>
  <div id="root" data-composition-id="pops" data-width="1920" data-height="1080">${deco('pops')}
${chs.map((c) => `    <div class="tr${fs1(c.t + 1)}" id="tr-${c.n}"><div class="wipe"></div><div class="trc"><div class="trn">${String(c.n + 1).padStart(2, '0')}</div><div class="trt" style="font-size:${sz('trt', c.title)}px">${esc(c.title)}</div><div class="trs">${esc(c.sub)}</div></div></div>`).join('\n')}
${ps.map((p) => `    <div class="pp${fs1(p.t + 1)}" id="pp-${p.n}"><div class="dim"></div><div class="pcard"><div class="pa" style="font-size:${sz('pa', p.a)}px">${esc(p.a)}</div><div class="pb">${esc(p.b)}</div></div></div>`).join('\n')}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const trans = ${mo('trans', (tl, el, s) => {
      const w = el + ' .wipe', c = el + ' .trc';
      tl.fromTo(w, { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.38, ease: 'power3.inOut' }, s);
      tl.fromTo(c + ' .trn', { opacity: 0, y: 40, scale: 0.8 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.8)' }, s + 0.25);
      tl.fromTo(c + ' .trt', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }, s + 0.36);
      tl.fromTo(c + ' .trs', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }, s + 0.46);
      tl.to(c, { opacity: 0, x: 60, duration: 0.25, ease: 'power2.in' }, s + 2.3);
      tl.set(w, { transformOrigin: '100% 50%' }, s + 2.45);
      tl.to(w, { scaleX: 0, duration: 0.38, ease: 'power3.inOut' }, s + 2.45);
    })};
    const pop = ${mo('pop', (tl, el, s) => {
      tl.fromTo(el + ' .dim', { opacity: 0 }, { opacity: 1, duration: 0.2 }, s);
      tl.fromTo(el + ' .pcard', { opacity: 0, scale: 0.55, rotation: -4 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2)' }, s);
      tl.fromTo(el + ' .pb', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, s + 0.3);
      tl.to(el + ' .pcard', { scale: 1.04, duration: 0.12, yoyo: true, repeat: 1, ease: 'power1.inOut' }, s + 0.75);
    })};
    for (const [s, id] of ${JSON.stringify(chs.map((c) => [c.t, 'tr-' + c.n]))}) {
      const el = '#' + id;
      tl.set(el, { visibility: 'visible' }, s);
      trans(tl, el, s);
      tl.set(el, { visibility: 'hidden' }, s + 2.85);
    }
    for (const [s, id] of ${JSON.stringify(ps.map((p) => [p.t, 'pp-' + p.n]))}) {
      const el = '#' + id;
      tl.set(el, { visibility: 'visible' }, s);
      pop(tl, el, s);
      tl.to(el, { opacity: 0, duration: 0.25, ease: 'power2.in' }, s + 2.35);
      tl.set(el, { visibility: 'hidden', opacity: 1 }, s + 2.6);
    }
    window.__timelines["pops"] = tl;
  </script>
</template>
`;
}

async function ipHtml() {
  const W = cfg.who, mod = await import(new URL('./ip/' + (W ? 'pic' : cfg.ip || 'catboy') + '.mjs', import.meta.url).href); // cfg.who：用自己的图片
  const speech = caps.map((c) => [r3(INTRO + c.start), r3(INTRO + c.end)]);
  const hookSpeech = hook.map((c) => [r3(HOOK_LEAD + c.start - hookSrc), r3(HOOK_LEAD + c.end - hookSrc)]);
  const A = [];
  for (const a of acts) { const k = a.act === 'point' && FLIP ? 'nod' : a.act; A.push([Td(a) + 0.1, k, k === 'nod' ? 1.4 : 2.4]); } // 小人在左边时，指画面的手会指到外面去，改成点头
  chapters.forEach((c) => { if (c.n > 0) A.push([r3(INTRO + atd(c) - 0.35), 'sign', 2.6, c.n + 1]); });
  if (hook.length) { const big = pops.find((p) => p.at >= H.from && p.at <= H.to); const hi = big ? big.at : H.to; A.push([r3(HOOK_LEAD + byIdx.get(hi).start - hookSrc), 'surprise', 2.2]); }
  A.push([r3(INTRO + MAIN + 0.6), 'wave', 6]);
  A.sort((a, b) => a[0] - b[0]);
  const B = bubbles.map((b, n) => ({ n, s: b.text, t: r3(Td(b) + 0.25) }));
  B.push({ n: B.length, s: (cfg.outro && cfg.outro.bye) || '下节课见！', t: r3(INTRO + MAIN + 1.2) });
  const tpl = fs.readFileSync(new URL(W ? './ip/rig-pic.js' : './ip/rig.js', import.meta.url), 'utf8');
  return `<template>
  <style>
    ${FONT}
    #root{position:absolute;inset:0;font-family:'NotoSC',sans-serif;}
    #ip-wrap{position:absolute;left:1490px;top:612px;width:400px;height:460px;}
    #ip-wrap svg{overflow:visible}
    .bub{position:absolute;right:280px;top:574px;visibility:hidden;opacity:0;transform-origin:100% 100%;}
    .bub span{display:block;background:#fff;color:${C.ink};font-size:32px;font-weight:800;padding:12px 24px;border-radius:26px;border:4px solid ${C.main};box-shadow:0 8px 20px rgba(0,0,0,.15);white-space:nowrap}
    .bub:after{content:'';position:absolute;right:34px;bottom:-16px;width:26px;height:26px;background:#fff;border-right:4px solid ${C.main};border-bottom:4px solid ${C.main};transform:rotate(45deg) skew(8deg,8deg);}
    ${css('ip')}${FLIP && S0.side ? `
    .bub.lf{right:auto;left:var(--bl,280px);transform-origin:0 100%} .bub.lf:after{right:auto;left:var(--al,34px)}` : ''}
  </style>
  <div id="root" data-composition-id="ip" data-width="1920" data-height="1080">
    <div id="ip-wrap">
      <svg id="ip-svg" viewBox="0 0 400 460" width="400" height="460">
${mod.svg(C, W, (f) => 'assets/ip/' + f)}
        <text id="ip-q" x="44" y="96" font-size="76" font-weight="900" fill="${C.main}" font-family="NotoSC" opacity="0">?</text>
        <text id="ip-ex" x="40" y="100" font-size="84" font-weight="900" fill="${C.main}" font-family="NotoSC" opacity="0">!</text>
        <g id="ip-spk" opacity="0" fill="#F2B233">
          <path d="M60 120 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6z"/><path d="M350 170 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4z"/><path d="M330 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/>
        </g>
      </svg>
    </div>
${B.map((b) => `    <div class="bub${FLIP && S0.side && b.t < INTRO + MAIN ? ' lf' : ''}" id="bub-${b.n}"><span>${esc(b.s)}</span></div>`).join('\n')}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const bub = ${mo('bub', (tl, el, s) => tl.fromTo(el, { opacity: 0, scale: 0.4, y: 20 }, { opacity: 1, scale: 1, y: 0, duration: 0.35, ease: 'back.out(2.4)' }, s))};
    const TOTAL = ${TOTAL};
    const SPEECH = ${JSON.stringify(hookSpeech.concat(speech))};
    const ACTS = ${JSON.stringify(A)};
${tpl}
    for (const [s, id] of ${JSON.stringify(B.map((b) => [b.t, 'bub-' + b.n]))}) {
      const b = '#' + id;
      tl.set(b, { visibility: 'visible' }, s);
      bub(tl, b, s);
      tl.to(b, { opacity: 0, y: -10, duration: 0.25, ease: 'power2.in' }, s + 2.4);
      tl.set(b, { visibility: 'hidden' }, s + 2.65);
    }
${FLIP && S0.side ? `    { const w = document.getElementById('ip-wrap'), dx = 1920 - 2 * w.offsetLeft - w.offsetWidth; tl.set(w, { x: dx }, ${INTRO}); tl.set(w, { x: 0 }, ${r3(INTRO + MAIN)}); // 正片里小人跟着侧栏到左边
      const b = document.querySelector('.bub:not(.lf)'), r = b && parseFloat(getComputedStyle(b).right); if (r) { const s = document.getElementById('root').style; s.setProperty('--bl', r + 'px'); s.setProperty('--al', getComputedStyle(b, ':after').right); } }
` : ''}${hideJs('#root', INTRO)}${away.some(([, b]) => !(b < MAIN)) ? `
    tl.set('#root', { opacity: 1 }, ${r3(INTRO + MAIN)});` : ''}
    window.__timelines["ip"] = tl;
  </script>
</template>
`;
}

function introHtml() {
  const lines = hook.map((c, n) => ({ n, text: c.text, s: r3(HOOK_LEAD + c.start - hookSrc), e: r3(HOOK_LEAD + (hook[n + 1] ? hook[n + 1].start : c.end + 0.5) - hookSrc) }));
  const bigIdx = (() => { const p = pops.find((p) => p.at >= H.from && p.at <= H.to); return p ? p.at : (hook.length ? hook[hook.length - 1].i : -1); })();
  const ts = r3(HOOK_LEAD + hookDur);
  const tags = (cfg.tags || []).filter(ok);
  return `<template>
  <style>
    ${FONT}
    #root{position:absolute;inset:0;font-family:'NotoSC',sans-serif;overflow:hidden;}
    #in-bg{position:absolute;inset:0;background:radial-gradient(circle at 30% 30%,${C.main2},${C.main} 55%,${C.deep});}
    #in-bg:after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.045) 0 2px,transparent 2px 30px);}
    #in-tag{position:absolute;left:80px;top:70px;color:#fff;font-size:30px;font-weight:700;letter-spacing:4px;padding:10px 26px;border:2px solid rgba(255,255,255,.6);border-radius:40px;${ok(cfg.tag) ? '' : 'display:none'}}
    .hl{position:absolute;left:0;width:1440px;top:400px;height:200px;display:flex;align-items:center;justify-content:center;visibility:hidden;}
    .hl span{color:#fff;font-weight:900;letter-spacing:3px;white-space:nowrap;text-shadow:0 8px 30px rgba(0,0,0,.25)}
    .hl em{font-style:normal;color:#FFD35C}
    .hl.big span{color:#FFD35C}
    #in-q{position:absolute;left:0;width:1440px;top:250px;text-align:center;color:rgba(255,255,255,.75);font-size:40px;font-weight:600;letter-spacing:6px;visibility:hidden}
    #in-title{position:absolute;left:0;width:1440px;top:250px;display:flex;flex-direction:column;align-items:center;visibility:hidden;color:#fff;}
    #in-title .a{font-size:64px;font-weight:700;opacity:.9;letter-spacing:8px}
    #in-title .b{font-weight:900;letter-spacing:4px;margin-top:6px;white-space:nowrap}
    #in-title .c{display:flex;gap:18px;margin-top:34px}
    #in-title .c i{font-style:normal;font-size:36px;font-weight:700;background:#fff;color:${C.main};padding:10px 26px;border-radius:40px}
    #in-title .d{margin-top:40px;font-size:30px;opacity:.8;letter-spacing:4px}
    #in-wipe{position:absolute;inset:0;background:${C.paper};transform-origin:0 50%;}
    ${css('intro')}
  </style>
  <div id="root" data-composition-id="intro" data-width="1920" data-height="1080">
    <div id="in-bg"></div>${deco('intro')}
    <div id="in-tag">${esc(ok(cfg.tag) ? cfg.tag : '')}</div>
    <div id="in-q">${esc(ok(H.lead) ? H.lead : '')}</div>
${lines.map((l) => { const big = hook[l.n].i === bigIdx; return `    <div class="hl ${big ? 'big' : ''}" id="hk-${l.n}"><span style="font-size:${sz(big ? 'big' : 'hl', l.text)}px">${hl(l.text)}</span></div>`; }).join('\n')}
    <div id="in-title">
      <div class="a">${esc(ok(cfg.kicker) ? cfg.kicker : '')}</div>
      <div class="b" style="font-size:${sz('title', cfg.title)}px">${esc(ok(cfg.title) ? cfg.title : '')}</div>
      <div class="c">${tags.map((t) => `<i>${esc(t)}</i>`).join('')}</div>
      <div class="d">${esc(ok(cfg.org) ? cfg.org : '')}</div>
    </div>
    <div id="in-wipe"></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const hook = ${mo('hook', (tl, el, s, e, big) => {
      if (big) {
        tl.fromTo(el, { opacity: 0, scale: 2.2 }, { opacity: 1, scale: 1, duration: 0.28, ease: 'power4.in' }, s);
        tl.fromTo(el, { x: -14 }, { x: 14, duration: 0.05, repeat: 5, yoyo: true, ease: 'none' }, s + 0.28);
        tl.set(el, { x: 0 }, s + 0.58);
      } else {
        tl.fromTo(el, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out' }, s);
      }
    })};
    const title = ${mo('title', (tl, s, end) => {
    tl.fromTo('#in-title .a', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, s);
    tl.fromTo('#in-title .b', { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(1.8)' }, s + 0.15);
    tl.fromTo('#in-title .c i', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.12, ease: 'back.out(2)' }, s + 0.6);
    tl.fromTo('#in-title .d', { opacity: 0 }, { opacity: 0.8, duration: 0.4 }, s + 1.0);
    tl.fromTo('#in-wipe', { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'power3.inOut' }, end - 0.5);
    })};
    tl.fromTo('#in-bg', { scale: 1.08 }, { scale: 1, duration: ${INTRO}, ease: 'none' }, 0);
    tl.fromTo('#in-tag', { opacity: 0, y: -20 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 0.1);
    tl.set('#in-q', { visibility: 'visible' }, 0.15);
    tl.fromTo('#in-q', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.15);
    tl.to('#in-q', { opacity: 0, duration: 0.3 }, ${Math.max(0.6, ts - 0.3)});
    for (const [s, e, id, big] of ${JSON.stringify(lines.map((l) => [l.s, l.e, 'hk-' + l.n, hook[l.n].i === bigIdx]))}) {
      const el = '#' + id;
      tl.set(el, { visibility: 'visible' }, s);
      hook(tl, el, s, e, big);
      tl.to(el, { opacity: 0, y: -30, duration: 0.18, ease: 'power2.in' }, e - 0.18);
      tl.set(el, { visibility: 'hidden' }, e);
    }
    tl.set('#in-title', { visibility: 'visible' }, ${ts});
    title(tl, ${ts}, ${INTRO});
    window.__timelines["intro"] = tl;
  </script>
</template>
`;
}

function outroHtml() {
  const O = cfg.outro || {};
  let pts = (O.points || []).slice(0, 4);
  if (!pts.length) pts = chapters.slice(0, 4).map((c) => ['check', c.title, c.sub]);
  return `<template>
  <style>
    ${FONT}
    #root{position:absolute;inset:0;font-family:'NotoSC',sans-serif;overflow:hidden;}
    #ou-bg{position:absolute;inset:0;background:${C.paper};}
    #ou-h{position:absolute;left:120px;top:90px;font-size:76px;font-weight:900;color:${C.ink};letter-spacing:4px}
    #ou-list{position:absolute;left:120px;top:205px;display:flex;flex-direction:column;gap:18px}
    .row{display:flex;align-items:center;gap:28px;background:#fff;border-radius:24px;padding:18px 36px 18px 24px;box-shadow:0 10px 30px rgba(0,0,0,.08);width:1180px;opacity:0}
    .ric{width:80px;height:80px;border-radius:22px;background:${C.main};color:#fff;display:flex;align-items:center;justify-content:center;flex:none}
    .ra{font-size:44px;font-weight:900;color:${C.ink}}
    .rb{font-size:30px;color:#6B5A55;margin-top:4px;font-weight:500}
    #ou-task{position:absolute;left:120px;top:900px;background:${C.main};color:#fff;font-size:40px;font-weight:800;padding:18px 40px;border-radius:50px;opacity:0;letter-spacing:2px;${O.task ? '' : 'display:none'}}
    #ou-end{position:absolute;left:${O.task ? Math.max(900, Math.round(230 + em(O.task) * 42)) : 120}px;top:912px;font-size:36px;font-weight:700;color:${C.ink};opacity:0;letter-spacing:6px}
    ${css('outro')}
  </style>
  <div id="root" data-composition-id="outro" data-width="1920" data-height="1080">
    <div id="ou-bg"></div>${deco('outro')}
    <div id="ou-h"${shrink('ouh', O.title || '本课要点')}>${esc(O.title || '本课要点')}</div>
    <div id="ou-list">
${pts.map(([ic, a, b], n) => `      <div class="row" id="ou-r${n}"><div class="ric">${icon(ic, 40, 2.2)}</div><div><div class="ra">${esc(a)}</div><div class="rb">${esc(b)}</div></div></div>`).join('\n')}
    </div>
    <div id="ou-task">${esc(O.task || '')}</div>
    <div id="ou-end">${esc(O.end || '')}</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const outro = ${mo('outro', (tl, n) => {
    tl.fromTo('#ou-h', { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' }, 0.3);
    for (let k = 0; k < n; k++) tl.fromTo('#ou-r' + k, { opacity: 0, x: -50 }, { opacity: 1, x: 0, duration: 0.45, ease: 'back.out(1.6)' }, 0.9 + k * 0.7);
    tl.fromTo('#ou-task', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.5, ease: 'back.out(2)' }, 4.2);
    tl.fromTo('#ou-end', { opacity: 0 }, { opacity: 1, duration: 0.6 }, 5.0);
    })};
    tl.fromTo('#ou-bg', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0);
    outro(tl, ${pts.length});
    tl.to('#ou-bg', { opacity: 1, duration: 0.1 }, ${OUTRO - 0.1});
    window.__timelines["outro"] = tl;
  </script>
</template>
`;
}

/** 底图、画框和盖在画面上的装饰；预览和成片用同一份 */
const ST = (() => {
  const st = K.stage?.(X) || {};
  return { ...st, css: `#bg{position:absolute;inset:0;background:${C.paper};overflow:hidden}
    #panel{position:absolute;left:${PX}px;top:${PY}px;width:${PW}px;height:${PH}px;border-radius:20px;overflow:hidden;background:#fff;z-index:2}
    #over{position:absolute;inset:0;z-index:2;pointer-events:none}
    ${st.css || ''}` };
})();
/** 画框圆角多大：铺满时收成直角 */
const R0 = +([...ST.css.matchAll(/#panel\{[^}]*border-radius:([\d.]+)/g)].pop()?.[1] || 0);
let SFX = [];
function indexHtml() {
  const sfx = [], put = (t, use, k = 0) => { const x = pickSfx(cfg.sfx, use, k); if (x && fs.existsSync(path.join(P, 'assets/sfx', x[0] + '.mp3'))) sfx.push([r3(Math.max(0, t)), x[0], x[2], x[1]]); };
  chapters.forEach((c, k) => put(c.n === 0 ? INTRO - 0.45 : Td(c) - 0.4, 'chap', k));
  pops.forEach((p) => put(Td(p) + 0.03, 'pop'));
  cards.forEach((k) => put(Td(k) + 0.15, 'card'));
  if (cfg.ip !== 'none') bubbles.forEach((b) => put(Td(b) + 0.25, 'bub'));
  if (hook.length) { const big = pops.find((p) => p.at >= H.from && p.at <= H.to); if (big) put(HOOK_LEAD + byIdx.get(big.at).start - hookSrc - 0.02, 'hit'); }
  if (S0.intro) put(HOOK_LEAD + hookDur + 0.1, 'star');
  if (S0.outro) put(INTRO + MAIN + 0.3, 'star');
  SFX = S0.sfx ? sfx : [];
  const aud = SFX.map(([t, f, v, d], n) => `    <audio id="sfx${n}" src="assets/sfx/${f}.mp3" data-start="${t}" data-duration="${d}" data-volume="${v}" data-track-index="9"></audio>`).join('\n');
  const host = (id, start, dur, z, kind = 'graphics') => `    <div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${start}" data-duration="${dur}" data-track-index="${z}" data-track-kind="${kind}" data-width="1920" data-height="1080" style="z-index:${z}"></div>`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=1920, height=1080" />
  <script src="assets/gsap.min.js"></script>
  <style>
    ${FONT}
    *{margin:0;padding:0;box-sizing:border-box}
    html,body{width:1920px;height:1080px;overflow:hidden;background:${C.paper}}
    #root{position:relative;width:1920px;height:1080px;font-family:'NotoSC',sans-serif;}
    ${ST.css}
    #cam{position:absolute;left:0;top:0;width:${PW}px;height:${PH}px;transform-origin:0 0;}
    #mainv{position:absolute;left:0;top:0;width:${PW}px;height:${PH}px;object-fit:fill;}
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
    <div id="bg">${ST.under || ''}</div>
    <div id="panel"><div id="cam">
      <video id="mainv" class="clip" src="assets/main.mp4" data-start="${INTRO}" data-duration="${r3(MAIN)}" data-track-index="0" data-has-audio="true" data-volume="1" playsinline></video>
    </div></div>
    <div id="over">${ST.over || ''}</div>
${S0.side ? host('side', INTRO, r3(MAIN), 3) : ''}
${cfg.captions === false ? '' : host('captions', INTRO, r3(MAIN), 4, 'captions')}
${host('pops', INTRO, r3(MAIN), 5)}
${S0.intro ? host('intro', 0, INTRO, 6) : ''}
${S0.outro ? host('outro', r3(INTRO + MAIN), OUTRO, 6) : ''}
${cfg.ip === 'none' ? '' : host('ip', 0, TOTAL, 8)}
${hook.length ? `    <audio id="hooka" src="assets/main.mp4" data-start="${HOOK_LEAD}" data-media-start="${r3(hookSrc)}" data-duration="${hookDur}" data-volume="1" data-track-index="7"></audio>` : ''}
${cfg.music ? `    <audio id="bgm" src="assets/bgm.m4a" data-start="0" data-duration="${TOTAL}" data-volume="1" data-track-index="8"></audio>` : ''}
${aud}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.set('#cam', { x: 0, y: 0, scale: 1 }, 0);
    tl.fromTo('#panel', { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }, ${r3(Math.max(0, INTRO - 0.3))});
    const M = ${JSON.stringify(CAM.moves)}, A = ${JSON.stringify(CAM.init)}, IN = ${INTRO}, cam = (v) => ({ x: v.x, y: v.y, scale: v.s }), box = (v) => ({ left: v.X, top: v.Y, width: v.W, height: v.H, borderRadius: ${R0} * (1 - v.f) });
    if (A.f) { tl.set('#panel', box(A), 0); tl.set('#cam', cam(A), 0); }
    M.forEach((v, n) => {
      const o = n ? M[n - 1] : A, e = { duration: v.d, ease: 'power2.inOut' };
      tl.to('#cam', { ...cam(v), ...e }, IN + v.t);
      if (o.X !== v.X || o.Y !== v.Y || o.W !== v.W || o.H !== v.H) tl.to('#panel', { ...box(v), ...e }, IN + v.t);
    });
${hideJs('#over', INTRO)}
    window.__timelines["main"] = tl;
  </script>
</body>
</html>
`;
}

fs.mkdirSync(path.join(P, 'compositions'), { recursive: true });
const out = { pops: popsHtml() };
if (cfg.captions !== false) out.captions = captionsHtml(); // 画面自带字幕、只留原来那层时不画
if (S0.side) out.side = sideHtml();
if (S0.intro) out.intro = introHtml();
if (S0.outro) out.outro = outroHtml();
if (cfg.ip !== 'none') out.ip = await ipHtml();
for (const f of fs.readdirSync(path.join(P, 'compositions'))) if (f.endsWith('.html') && !out[f.replace('.html', '')]) fs.unlinkSync(path.join(P, 'compositions', f));
for (const [k, v] of Object.entries(out)) fs.writeFileSync(path.join(P, 'compositions', k + '.html'), v);
fs.writeFileSync(path.join(P, 'index.html'), indexHtml());
fs.copyFileSync(new URL('../lib/gsap.min.js', import.meta.url), path.join(P, 'assets', 'gsap.min.js'));
fs.writeFileSync(path.join(DIR, 'work', 'timing.json'), JSON.stringify({ INTRO, MAIN, OUTRO, TOTAL, HOOK_LEAD, hookSrc, hookDur, panel: { x: PX, y: PY, w: PW, h: PH, r: R0 }, capY: CAPY, stage: ST, cam: { ...CAM, modes: CAM.modes.map(([a, b, ...r]) => [a, Math.min(b, MAIN), ...r]) }, zooms: zoomList.map((z) => ({ t0: r3(z.t0), t1: r3(z.t1), n: z._n })), flip: FLIP && S0.side, sfx: SFX, theme: C, skin: K.id, cardDur: K.cardDur || 0, comps: Object.keys(out) }, null, 1));
console.log(`工程已生成：片头 ${INTRO}s + 正片 ${r3(MAIN)}s + 片尾 ${OUTRO}s = ${TOTAL}s；字幕 ${caps.length} 句，章节 ${chapters.length}，字卡 ${cards.length}，金句 ${pops.length}，气泡 ${bubbles.length}，放大镜头 ${(plan.zooms || []).length}（+自动跟随 ${autoZ.length} 候选）`);
