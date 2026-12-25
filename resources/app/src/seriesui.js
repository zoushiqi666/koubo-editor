// 合集的界面：视频类型小卡、分段向导、首页的合集卡片、编辑器里的上一集下一集
import { I } from '/src/uicons.mjs';
import { cutAt } from '/src/split.mjs';

if (!document.querySelector('link[href="/src/series.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/src/series.css' }));
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hms = (t) => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`; };
const about = (s) => (s < 90 ? `${Math.max(10, Math.round(s / 10) * 10)} 秒` : s < 5400 ? `${Math.round(s / 60)} 分钟` : `${(s / 3600).toFixed(1)} 小时`);

/** 视频类型小卡。点了选哪个由调用的地方接 [data-type]；正在用自己存的模板时多一张 */
export function typePick(templates, cur) {
  const L = templates.filter((t) => t.type).sort((a, b) => a.type.order - b.type.order), mine = templates.find((t) => t.name === cur && !t.type); if (mine) L.push({ ...mine, type: { icon: 'tpl', tag: '我自己存的模板' } });
  return `<div class="tys">${L.map((t) => `<button class="ty${t.name === cur ? ' on' : ''}" data-type="${esc(t.name)}" data-tip="${esc(t.desc)}">${I(t.type.icon, 18)}<span><b>${esc(t.name.replace('（默认）', ''))}</b><small>${esc(t.type.tag)}</small></span></button>`).join('')}</div>`;
}

// ---------------- 分段向导 ----------------
/** o：{ from:'draft'|'video', dir, video, srt, sub, name, template, skin }。建好合集后回首页 */
export async function wizard(ctx, o) {
  const { api, dialog, close, toast, guard, BOOT } = ctx, src = { from: o.from, dir: o.dir, video: o.video, srt: o.srt }, T = ctx.HOME.templates;
  let r = await api('split', { ...src, gap: 1 }), gap = 1, job = null, off = new Set(), cuts = {}, pause = {}, names = {}, tpl = T.some((t) => t.name === o.template) ? o.template : '讲课教程（默认）', skin = o.skin || 'blue', speed = T.find((t) => t.name === tpl)?.speed || 1;
  const base = o.name || r.name, pics = {}, video = o.from === 'video';
  const d = dialog(`<button class="ghost ic dx" data-x aria-label="关掉" data-tip="关掉　Esc">${I('x')}</button><h2>${video ? '把长视频切成几集' : '把长草稿分成几条片子'}</h2>
    <div class="sw-b"><div class="sw-l"><div class="sw-t"></div><div class="sw-s"></div></div>
    <div class="sw-r"><div class="h">视频类型</div>${typePick(T, tpl)}<div class="h">成片样式</div>${ctx.skinPick(skin)}<div class="h">成片速度</div><div class="sw-v">${[1, 1.1, 1.2, 1.25].map((v) => `<button data-v="${v}">${v === 1 ? '原速' : v + ' 倍'}</button>`).join('')}</div>${video ? '' : `<div class="h">空多久算分段</div><div class="sw-g"><input type="number" id="sg" min="0.2" max="600" step="0.5" value="1" aria-label="空多久算分段"><span>秒。草稿里空白不到这么久的，算同一段</span></div>`}</div></div>
    <div class="foot"><span class="l" id="sf"></span><button data-x>取消</button><button class="pri" id="go">开始做</button></div>`, true);
  d.classList.add('sw'); $$('[data-x]', d).forEach((b) => b.addEventListener('click', () => stop())); const stop = () => { if (job) api('cancel', { n: job }); job = null; };

  /** 勾上的切点把一段分成几集 */
  const cutOn = (i) => (cuts[i] || []).filter((c) => c.on).map((c) => c.t).sort((a, b) => a - b);
  const pieces = () => { let n = 0; const L = r.segs.flatMap((s, i) => [0, ...cutOn(i)].map((a, k, A) => ({ seg: i, a, b: A[k + 1] ?? s.dur, key: i + ':' + a, on: !off.has(i + ':' + a) }))), all = L.filter((p) => p.on).length; for (const p of L) p.title = names[p.key] ?? (p.on && all > 1 ? `${base} ${++n}` : (p.on && n++, base)); return L; };
  const mid = (p) => Math.round(((p[0] + p[1]) / 2) * 30) / 30, mark = (i, t, on = true) => ({ ...cutAt(t, pause[i] || [], r.segs[i].caps), on, own: true });
  /** 附近停得最久的地方；没有就原地 */
  const snap = (i, t, w) => { const p = (pause[i] || []).filter((x) => Math.abs(mid(x) - t) < w).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]; return p ? mid(p) : t; };

  function top() {
    const x = (t) => (t / r.total) * 100 + '%', L = r.segs, gaps = L.slice(1).map((s, i) => [L[i].o + L[i].d, s.o]);
    $('.sw-t', d).innerHTML = `<div class="sw-bar">${gaps.map(([a, b]) => `<i style="left:${x(a)};width:${x(b - a)}">${(b - a) / r.total > 0.07 ? `空 ${hms(b - a)}` : ''}</i>`).join('')}${L.map((s, i) => `<button data-to="${i}" class="${pieces().some((p) => p.seg === i && p.on) ? '' : 'no'}" style="left:${x(s.o)};width:${x(s.d)}" data-tip="第 ${i + 1} 段，草稿里 ${hms(s.o)} 到 ${hms(s.o + s.d)}">${i + 1}${(cuts[i] || []).map((c) => `<u class="${c.on ? 'on' : ''}" style="left:${(c.t / s.dur) * 100}%"></u>`).join('')}</button>`).join('')}</div>
    <p class="tip">${video ? `总长 ${hms(r.total)}` : `草稿总长 ${hms(r.total)}，按空白分成 ${L.length} 段${r.speed === 1 ? '' : `。草稿里是 ${r.speed} 倍速，会按原速重新剪，时长都按原速算`}`}${r.others ? `。另外 ${r.others} 个画中画、文字、音频不会导入` : ''}${r.words ? '' : r.asr ? '。没有字幕，会听声音认出文字' : '。没有字幕，也没装“本地识别”，会先只剪停顿，打开以后再补文字'}</p>`;
    $$('[data-to]', d).forEach((b) => (b.onclick = () => $(`[data-seg="${b.dataset.to}"]`, d).scrollIntoView({ block: 'start', behavior: 'smooth' })));
  }
  function list() {
    const P = pieces(), box = $('.sw-s', d), y = box.scrollTop;
    box.innerHTML = r.segs.map((s, i) => {
      const L = P.filter((p) => p.seg === i), C = cuts[i] || [];
      return `<div data-seg="${i}">${s.long ? `<div class="sw-h"><b>${s.dur > 900 ? `${video ? '整条' : `第 ${i + 1} 段`}有 ${hms(s.dur)}，建议切开` : '要切开吗'}</b><span>${!cuts[i] ? '正在听一遍，找适合切的地方…' : C.length ? '勾上才会切。竖线能拖，点横条的空处能自己加' : s.dur > 900 ? '没找到合适的停顿，可以点横条自己加切点' : '点横条就能加切点，会自动贴到附近的停顿上'}</span></div>
        <div class="sw-c" data-i="${i}">${L.map((p) => `<i class="${p.on ? '' : 'no'}" style="left:${(p.a / s.dur) * 100}%;width:${((p.b - p.a) / s.dur) * 100}%">${hms(p.b - p.a)}</i>`).join('')}${C.map((c, n) => `<button class="${c.on ? 'on' : ''}" data-m="${n}" style="left:${(c.t / s.dur) * 100}%" aria-label="${hms(c.t)} 的切点，拖动可以挪"></button>`).join('')}</div>
        ${C.map((c, n) => `<div class="sw-k"><label><input type="checkbox" data-c="${n}" data-i="${i}" ${c.on ? 'checked' : ''}><b>${hms(c.t)}</b><span>${esc(c.why)}</span></label><button class="ghost ic" data-mv="-1" data-c="${n}" data-i="${i}" data-tip="挪到前一个停顿">${I('left', 14)}</button><button class="ghost ic" data-mv="1" data-c="${n}" data-i="${i}" data-tip="挪到后一个停顿">${I('right', 14)}</button>${c.own ? `<button class="ghost ic" data-rm="${n}" data-i="${i}" data-tip="去掉这个切点">${I('x', 14)}</button>` : '<span></span>'}</div>`).join('')}` : ''}
        ${L.map((p) => `<div class="sw-p${p.on ? '' : ' no'}" data-key="${p.key}"><input type="checkbox" ${p.on ? 'checked' : ''} aria-label="要这一段"><div class="pic">${pics[p.key] ? `<img src="${pics[p.key]}" alt="">` : I('film', 20)}</div><div><input value="${esc(p.title)}" maxlength="60" aria-label="标题"><small>${s.long && L.length > 1 ? `${video ? "" : `第 ${i + 1} 段的 `}${hms(p.a)} 到 ${hms(p.b)}` : video ? '整条' : `第 ${i + 1} 段，草稿里 ${hms(s.d)}，${s.n} 个切口`}</small></div><b>${hms(p.b - p.a)}</b></div>`).join('')}</div>`;
    }).join(''); box.scrollTop = y;
    $$('.sw-p', box).forEach((e) => { const p = P.find((x) => x.key === e.dataset.key), [c, t] = $$('input', e); c.onchange = () => { c.checked ? off.delete(p.key) : off.add(p.key); draw(); }; t.oninput = () => (names[p.key] = t.value); t.onblur = () => { if (!t.value.trim()) { delete names[p.key]; draw(); } }; pic(p); });
    $$('[data-c]', box).forEach((e) => { const i = +e.dataset.i, c = cuts[i][+e.dataset.c]; if (e.type === 'checkbox') e.onchange = () => { c.on = e.checked; draw(); }; else e.onclick = () => { const L = (pause[i] || []).map(mid), t = e.dataset.mv > 0 ? L.find((x) => x > c.t + 0.05) : L.findLast((x) => x < c.t - 0.05); if (t) { Object.assign(c, mark(i, t, c.on)); draw(); } }; });
    $$('[data-rm]', box).forEach((e) => (e.onclick = () => { cuts[+e.dataset.i].splice(+e.dataset.rm, 1); draw(); }));
    $$('.sw-c', box).forEach((bar) => {
      const i = +bar.dataset.i, dur = r.segs[i].dur, at = (e) => { const q = bar.getBoundingClientRect(); return Math.max(10, Math.min(dur - 10, ((e.clientX - q.left) / q.width) * dur)); }, w = () => (7 / bar.clientWidth) * dur;
      bar.onclick = (e) => { if (e.target.closest('button') || !cuts[i]) return; cuts[i].push(mark(i, snap(i, at(e), w()))); draw(); };
      $$('[data-m]', bar).forEach((b) => (b.onpointerdown = (e) => {
        const c = cuts[i][+b.dataset.m], x0 = e.clientX; let t = null; b.setPointerCapture(e.pointerId);
        b.onpointermove = (m) => { if (t === null && Math.abs(m.clientX - x0) < 4) return; t = snap(i, at(m), w()); b.style.left = (t / dur) * 100 + '%'; b.dataset.t = hms(t); };
        b.onpointerup = b.onpointercancel = () => { b.onpointermove = b.onpointerup = b.onpointercancel = null; if (t === null) c.on = !c.on; else Object.assign(c, mark(i, t)); draw(); };
      }));
    });
  }
  async function pic(p) { if (pics[p.key] !== undefined) return; pics[p.key] = ''; const s = await api('splitpic', { ...src, gap, seg: p.seg, t: p.a + (p.b - p.a) * 0.3 }).catch(() => null); if (!s?.src) return; pics[p.key] = s.src; const e = $(`.sw-p[data-key="${p.key}"] .pic`, d); if (e) e.innerHTML = `<img src="${s.src}" alt="">`; }
  function foot() { const L = pieces().filter((p) => p.on), t = L.reduce((a, p) => a + p.b - p.a, 0); $('#sf', d).innerHTML = L.length ? `会做成 <b>${L.length}</b> 条片子，大约要 <b>${about(t * r.rate)}</b>。做好一条就能先剪一条` : '一段都没选'; $('#go', d).disabled = !L.length; $$('[data-v]', d).forEach((b) => b.classList.toggle('on', +b.dataset.v === speed)); }
  function draw() { for (const i in cuts) cuts[i].sort((a, b) => a.t - b.t); top(); list(); foot(); }
  /** 后台听一遍，给太长的段找切点 */
  async function hear() {
    stop(); if (!r.segs.some((s) => s.long)) return; const n = (job = (await api('splitcuts', { ...src, gap })).job);
    for (;;) {
      if (job !== n || !d.isConnected) { if (job === n) stop(); return; } const j = await api('job', { n });
      if (!j.done) { await new Promise((k) => setTimeout(k, 400)); continue; } if (job !== n) return; job = null; if (j.err) { r.segs.forEach((s, i) => (cuts[i] ||= [])); draw(); throw new Error(j.err); }
      for (const [i, x] of Object.entries(j.result)) { pause[i] = x.pauses; cuts[i] = [...x.cuts.map((c) => ({ ...c, on: false })), ...(cuts[i] || [])]; } return draw();
    }
  }
  $$('[data-type]', d).forEach((b) => (b.onclick = () => { tpl = b.dataset.type; speed = T.find((t) => t.name === tpl).speed || 1; $$('[data-type]', d).forEach((x) => x.classList.toggle('on', x === b)); foot(); }));
  $$('[data-skin]', d).forEach((b) => (b.onclick = () => { skin = b.dataset.skin; $$('[data-skin]', d).forEach((x) => x.classList.toggle('on', x === b)); }));
  $$('[data-v]', d).forEach((b) => (b.onclick = () => { speed = +b.dataset.v; foot(); }));
  if ($('#sg', d)) $('#sg', d).onchange = guard(async (e) => { const v = Math.max(0.2, +e.target.value || 1); e.target.value = v; if (v === gap) return; const n = await api('split', { ...src, gap: v }); r = n; gap = v; off = new Set(); cuts = {}; pause = {}; names = {}; for (const k in pics) delete pics[k]; draw(); await hear(); });
  $('#go', d).onclick = guard(async () => {
    $('#go', d).disabled = true; stop(); const eps = pieces().filter((p) => p.on).map(({ seg, a, b, title }) => ({ seg, a, b, title: title.trim() || base }));
    if (video && eps.length === 1 && eps[0].b - eps[0].a > r.total - 1) { const q = await api('create', { ...src, sub: o.sub || (o.srt ? 'srt' : 'auto'), template: tpl, name: eps[0].title, skin, speed }), x = await ctx.run('新建工程', q.job); return ctx.open(x.id); } // 没切开就是普通工程
    try { const q = await api('seriesnew', { ...src, gap, name: base, template: tpl, skin, speed, eps }); BOOT.settings.skin = skin; api('settings', { skin }); shown.add(q.id); } catch (e) { $('#go', d).disabled = false; throw e; }
    close(); toast(`开始做了，一共 ${eps.length} 条，做好一条就能先打开剪`); ctx.watch(); await ctx.home();
  });
  draw(); await hear();
}

// ---------------- 首页的合集卡片 ----------------
const shown = new Set(); let timer = null; // 展开着的合集
const cover = (e) => (e?.pid ? `<img alt="" src="/p/${encodeURIComponent(e.pid)}/cover" onerror="this.remove()">` : '');
const saying = (s) => { const ok = s.eps.filter((e) => e.pid).length, bad = s.eps.filter((e) => e.state === 'err').length, b = s.busy, k = b && s.eps.find((e) => e.key === b.cur); return `${ok === s.eps.length ? '都做好了' : `做好 ${ok} 集`}${bad ? `，${bad} 集出错` : ''}${b ? `，正在${b.title.startsWith('导出') ? '导出' : '做'}${k ? `第 ${k.n} 集` : ''}　${b.pct}%` : ''}`; };
const cardsOf = (HOME) => `<div class="phead"><h2>合集</h2><span class="n">${HOME.series.length} 个</span></div>${HOME.series.map((s) => {
  const wait = s.eps.filter((e) => e.state === 'wait').length, ok = s.eps.filter((e) => e.state === 'ok'), on = shown.has(s.id);
  return `<div class="srs${on ? ' on' : ''}" data-id="${s.id}"><div class="sr-h" data-a="fold" role="button" tabindex="0" aria-expanded="${on}"><div class="pic">${I('film', 24)}${cover(ok[0])}<span>${s.eps.length} 集</span></div>
    <div class="sr-m"><b>${esc(s.name)}</b><small><span data-say>${saying(s)}</span>　共 ${hms(s.eps.reduce((a, e) => a + e.dur, 0))}</small><div class="sr-p">${s.eps.map((e) => `<i class="${e.state}" data-tip="第 ${e.n} 集　${esc(e.title)}"></i>`).join('')}</div></div>
    ${s.busy ? `<button data-a="stop">${I('x', 14)}停下</button>` : wait ? `<button class="pri" data-a="run">${I('play', 14)}接着做（${wait} 集）</button>` : ''}${ok.length && !s.busy ? `<button data-a="out">${I('out', 14)}全部导出</button>` : ''}<button class="ghost ic" data-a="more" aria-label="更多操作">${I('more')}</button>${I('cdown', 18)}</div>
    ${on ? `<div class="sr-e">${s.eps.map((e) => { const p = HOME.projects?.find((x) => x.id === e.pid); return `<div class="sr-r ${e.state}" data-key="${e.key}" ${e.pid ? 'data-a="open" role="button" tabindex="0"' : ''}><u>${e.n}</u><div class="pic">${I('film', 18)}${cover(e)}</div><div><b>${esc(e.title)}</b><small>${e.state === 'ok' ? (p?.left ? `${p.left} 句标黄待看` : '做好了，点开就能剪') : e.state === 'now' ? `<span data-now>${esc(s.busy.step)}</span>` : e.state === 'err' ? esc(e.err || '没做成') : s.busy ? '排队中' : '还没做'}</small></div><span class="t">${hms(e.dur)}</span>${e.pid ? `<button data-a="open">${I('play', 13)}打开</button><button class="ghost ic" data-a="ep" aria-label="更多操作">${I('more')}</button>` : e.state === 'err' ? `<button data-a="redo">${I('replay', 13)}重做这一集</button><button class="ghost ic" data-a="drop" data-tip="不要这一集了">${I('trash', 14)}</button>` : e.state === 'wait' && !s.busy ? `<span></span><button class="ghost ic" data-a="drop" data-tip="不要这一集了">${I('trash', 14)}</button>` : '<span></span><span></span>'}</div>`; }).join('')}</div>` : ''}</div>`;
}).join('')}`;
/** 首页合集区的 HTML；没有合集是空的 */
export const seriesCards = (HOME) => (HOME.series?.length ? `<section id="series">${cardsOf(HOME)}</section>` : '');
/** 绑事件。有合集在做就自己刷新进度。ctx 里另外要有 rename、removeUi（ui.js 现成的） */
export function bindSeries(ctx, root) {
  const { api, dialog, close, toast, guard, menu } = ctx, H = ctx.HOME, box = $('#series', root); clearTimeout(timer); if (!box) return;
  const key = () => JSON.stringify(H.series.map((s) => ({ ...s, busy: !!s.busy }))); let was = key();
  const paint = () => { was = key(); box.innerHTML = cardsOf(H); };
  const gone = () => !box.isConnected || $('#home').classList.contains('hide'); // 去剪别的工程了：首页只是藏起来，回来会重新绑
  async function tick() {
    clearTimeout(timer); if (gone()) return; const ok = (L) => L.flatMap((s) => s.eps).filter((e) => e.state === 'ok').length, n0 = ok(H.series), ids = H.series.map((s) => s.id).join(), { list } = await api('series').catch(() => ({ list: H.series })); if (gone()) return;
    H.series = list; if (list.map((s) => s.id).join() !== ids) return ctx.home(); if (ok(list) !== n0) H.projects = (await api('home')).projects;
    if (key() !== was) paint(); else for (const s of list) { const c = $(`[data-id="${s.id}"]`, box); $('[data-say]', c).textContent = saying(s); if (s.busy && $('[data-now]', c)) $('[data-now]', c).textContent = s.busy.step; }
    if (list.some((s) => s.busy)) timer = setTimeout(guard(tick), 1200);
  }
  const act = guard(async (a, s, e, ev) => {
    if (a === 'fold') { shown.has(s.id) ? shown.delete(s.id) : shown.add(s.id); return paint(); }
    if (a === 'open') return ctx.open(e.pid);
    if (a === 'run' || a === 'redo') { await api('seriesrun', { id: s.id, key: e?.key }); ctx.watch(); return tick(); }
    if (a === 'stop') { await api('cancel', { n: s.busy.n }); toast(s.busy.title === '做合集' || s.busy.title === '重做一集' ? '停下了，做好的都在。点“接着做”会从没做完的那集重新开始' : '停下了，已经导出好的几集都在', 'tip'); return setTimeout(guard(tick), 600); }
    if (a === 'out') return outUi(ctx, s, tick);
    if (a === 'drop') return ask(ctx, `不要“${esc(e.title)}”这一集了？`, '后面的集数和下集预告会跟着改。草稿和原视频不会动。', '不要了', async () => { await api('seriesdel', { id: s.id, key: e.key }); ctx.home(); });
    const x = ev.clientX || ev.target.getBoundingClientRect().left, y = ev.clientY || ev.target.getBoundingClientRect().bottom;
    if (a === 'ep') return menu(x, y, [['play', '打开', () => guard(ctx.open)(e.pid)], ['pen', '重命名', () => ctx.rename(e.pid, e.title)], ['folder', '打开所在文件夹', () => api('play', { file: H.projectsDir + '\\' + e.pid })], null, ['trash', '删除', () => guard(ctx.removeUi)([e.pid]), true]]);
    menu(x, y, [['pen', '重命名合集', () => { const d = dialog(`<h2>重命名合集</h2><div class="f"><input id="rn" value="${esc(s.name)}" maxlength="60"></div><div class="foot"><button data-x>取消</button><button class="pri" id="go">保存</button></div>`); $('#rn', d).select(); $('#go', d).onclick = guard(async () => { await api('seriesset', { id: s.id, name: $('#rn', d).value }); close(); ctx.home(); }); }], null, ['trash', '删除整个合集', () => {
      if (s.busy) return toast('合集正在忙，先停下来再删', 'tip'); const L = s.eps.filter((q) => q.pid).map((q) => q.pid);
      ask(ctx, `删除合集“${esc(s.name)}”？`, `${L.length ? `${L.length} 集的工程和成片会一起放进 Windows 回收站，删错了可以还原。` : ''}草稿和原视频不会动。${L.length ? '导出过的剪映草稿会缺素材。' : ''}`, '删除', async () => { if (L.length) await api('remove', { ids: L }); await api('seriesdel', { id: s.id }); ctx.home(); });
    }, true]]);
  });
  const hit = (ev) => { const b = ev.target.closest('[data-a]'); if (!b) return; ev.stopPropagation(); const s = H.series.find((q) => q.id === b.closest('.srs').dataset.id), k = b.closest('[data-key]')?.dataset.key; act(b.dataset.a, s, s.eps.find((q) => q.key === k), ev); };
  box.onclick = hit; box.onkeydown = (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.getAttribute('role') === 'button') { ev.preventDefault(); hit(ev); } };
  box.oncontextmenu = (ev) => { const b = $('[data-a="ep"]', ev.target.closest('.sr-r') || document.createElement('i')) || $('[data-a="more"]', ev.target.closest('.sr-h') || document.createElement('i')); if (b) { ev.preventDefault(); act(b.dataset.a, H.series.find((q) => q.id === b.closest('.srs').dataset.id), H.series.flatMap((q) => q.eps).find((q) => q.key === b.closest('[data-key]')?.dataset.key), ev); } };
  if (H.series.some((s) => s.busy)) timer = setTimeout(guard(tick), 1200);
}
function ask(ctx, title, text, yes, fn) { const d = ctx.dialog(`<h2>${title}</h2><p class="tip">${text}</p><div class="foot"><button data-x>取消</button><button class="dan" id="go">${I('trash')}${yes}</button></div>`); $('#go', d).onclick = ctx.guard(async () => { $('#go', d).disabled = true; try { await fn(); } finally { ctx.close(); } }); }
/** 选画质，按顺序导出每一集 */
function outUi(ctx, s, tick) {
  const { api, close, toast, BOOT } = ctx, ok = s.eps.filter((e) => e.state === 'ok').length, left = s.eps.length - ok; let k = BOOT.quality[BOOT.settings.quality] ? BOOT.settings.quality : 'hi';
  const d = ctx.dialog(`<h2>全部导出</h2><p>${ok} 集按顺序一集一集导出，进度在右下角。${left ? `还有 ${left} 集没做好，这次不包括。` : ''}</p><div class="h">导出成视频</div><div class="qs">${Object.entries(BOOT.quality).map(([q, n]) => `<button class="ql" data-q="${q}"><b>${esc(n)}</b><em>正在估时间…</em></button>`).join('')}</div><div class="h">或者导出成剪映草稿</div><button class="ql" data-q="draft" style="width:100%"><b>剪映草稿</b><small>每集一份，字幕、字卡都能在剪映里改。${s.speed === 1 ? '' : '剪映草稿是原速的，要加速在剪映里调。'}</small></button><p class="tip" style="margin-top:12px">存在每一集自己的工程文件夹里${s.speed === 1 ? '' : `，视频是 ${s.speed} 倍速`}。导出时可以继续剪。</p><div class="foot"><button data-x>取消</button><button class="pri" id="go">开始导出</button></div>`);
  const pick = () => $$('[data-q]', d).forEach((b) => b.classList.toggle('on', b.dataset.q === k)); pick();
  $$('[data-q]', d).forEach((b) => { b.onclick = () => { k = b.dataset.q; pick(); }; if (b.dataset.q !== 'draft') api('seriesest', { id: s.id, q: b.dataset.q }).then((r) => { $('em', b).textContent = '大约 ' + about(r.sec); }).catch(() => { $('em', b).textContent = ''; }); });
  $('#go', d).onclick = ctx.guard(async () => { await api('seriesout', { id: s.id, kind: k === 'draft' ? 'draft' : 'video', q: k }); if (k !== 'draft') { BOOT.settings.quality = k; api('settings', { quality: k }); } close(); toast('开始导出了，进度在右下角'); ctx.watch(); tick(); });
}

// ---------------- 编辑器里的一小条 ----------------
/** 返回 { html, bind(root) }。o：{ id: 工程名, p: 工程, settle: 等自动保存写完 } */
export function seriesBar(ctx, { id, p, settle }) {
  const own = !!p.series.own;
  return {
    html: `<div id="srbar"><button class="ghost ic" data-go="-1" disabled aria-label="上一集">${I('left')}</button><b>${esc(p.series.auto.kicker || '合集')}</b><button class="ghost ic" data-go="1" disabled aria-label="下一集">${I('right')}</button><label class="ck" data-tip="不勾：样式、小人、配乐音效、版式、错字词在任何一集里改了，整个合集都跟上。勾上：这一集自己管自己的"><input type="checkbox" ${own ? 'checked' : ''}>这一集单独设置</label></div>`,
    async bind(root) {
      const { api } = ctx; $('input', root).onchange = ctx.guard(async (e) => { const on = e.target.checked; await settle(); await api('seriesown', { id, own: on }); await ctx.open(id); ctx.toast(on ? '这一集以后单独设置，改了不影响别的集' : '改回和整个合集一样了'); });
      const { list } = await api('series'), s = list.find((x) => x.id === p.series.id), k = s ? s.eps.findIndex((e) => e.pid === id) : -1; if (k < 0) return;
      $$('[data-go]', root).forEach((b) => { const e = s.eps[k + +b.dataset.go]; if (!e) return; b.dataset.tip = `${b.dataset.go > 0 ? '下' : '上'}一集：${e.title}${e.pid ? '' : '（还没做好）'}`; b.disabled = !e.pid; b.onclick = ctx.guard(async () => { await settle(); await ctx.open(e.pid); }); });
    },
  };
}
