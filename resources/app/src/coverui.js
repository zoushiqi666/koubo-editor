// 封面编辑界面：上面挑版式，左边大画布，右边改选中的东西。画布里放的就是导出用的那份 HTML（隔在 shadow 里，软件自己的样式串不进去）
import { SIZE, LAYS, POSES, BASE, fontCss, defaultCover, coverView, coverParts, titleCandidates } from '/src/cover.mjs';

const NAME = { title: '标题', kick: '小标', badge: '角标', man: '小人', shot: '截图' }, COLORS = [['main', '主色'], ['main2', '亮一点'], ['deep', '深一点'], ['ink', '文字'], ['paper', '背景']];
const GUIDE = [
  ['苹果手机', '照片里长按人物，等边上亮一圈，点“共享”，选“存储图像”。传到电脑要当“文件”发，直接当图片发会变成白底。'],
  ['Windows 11 画图', '用画图打开照片，点“图像”那一格里的“删除背景”，再另存为 PNG。'],
  ['Windows 11 照片', '打开照片点“编辑”，选“背景”里的“删除”，点“应用”，另存成 PNG。'],
  ['剪映电脑版', '照片放到轨道上，右边“画面”里打开“智能抠像”，背景别加颜色。再点预览窗口右上角的菜单，选“导出静帧画面”，格式选 PNG。'],
  ['安卓手机', '相册的编辑里一般有“抠图”。各家存出来的不一样，存成白底的不能用。'],
];
let cx; /** 任何写法的颜色变成 #rrggbb，给取色框用 */
const hex = (v) => { cx ||= new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#888'; cx.fillStyle = v; cx.clearRect(0, 0, 1, 1); cx.fillRect(0, 0, 1, 1); return '#' + [...cx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => x.toString(16).padStart(2, '0')).join(''); };

/** 打开封面编辑。改动直接写进 ctx.p.cover，停手一会儿自动调 ctx.commit()；关掉后返回 */
export async function openCover(ctx) {
  const { api, dialog, close, run, toast, guard, esc, I, X, $, $$, id, p, total, who, commit } = ctx, asset = (f) => `/p/${encodeURIComponent(id)}/封面/${encodeURIComponent(f)}`;
  if (!$('#cs-font')) { const s = document.createElement('style'); s.id = 'cs-font'; s.textContent = fontCss((f) => '/engine/fonts/' + f); document.head.append(s); }
  let c = p.cover ? structuredClone(p.cover) : defaultCover(p), ratio = 'h', sel = null, V, box = {}, z = 1, ta = null, last = JSON.stringify(c), key = '', at = 0, saveT = null, undo = [], redo = [];

  const el = document.createElement('div'); el.className = 'cs load'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '做封面');
  el.innerHTML = `<header><button class="ghost" data-a="end">${I('left')}返回剪辑</button><b>封面</b><button class="ghost ic" data-a="undo" data-tip="撤销　Ctrl+Z">${I('undo')}</button><button class="ghost ic" data-a="redo" data-tip="重做　Ctrl+Y">${I('redo')}</button><span class="grow"></span><div class="cs-r"><button data-r="h">横版 16:9</button><button data-r="v">竖版 9:16</button></div><span class="grow"></span><button class="pri" data-a="out" data-tip="横版和竖版各出一张，放在工程文件夹里">${I('out')}导出 PNG</button></header>
    <div class="cs-k">${Object.entries(LAYS).map(([k, L]) => `<button data-k="${k}" data-tip="${L.name}${k === (p.cfg.skin || 'blue') ? '（和成片一套）' : ''}"><span class="th"><span class="tv"></span></span><span>${L.name}</span></button>`).join('')}</div>
    <div class="cs-m"><div class="cs-p"><div class="cs-v"></div><div class="cs-s hide">${['00', '10', '01', '11'].map((k) => `<i data-c="${k}"></i>`).join('')}</div></div></div>
    <aside class="cs-i"></aside><input type="file" class="hide" accept="image/*">`;
  document.body.append(el);
  const behind = $$('#top,#home,#edit').map((e) => [e, e.inert]); behind.forEach(([e]) => (e.inert = true)); // 盖在下面的界面先点不到
  const M = $('.cs-m', el), PV = $('.cs-p', el), root = $('.cs-v', el).attachShadow({ mode: 'open' }), F = $('.cs-s', el), side = $('.cs-i', el), pickEl = $('input[type=file]', el), thumbs = $$('.cs-k button', el).map((b) => [b.dataset.k, $('.tv', b).attachShadow({ mode: 'open' }), $('.tv', b)]);

  // ---------------- 改动、撤销、保存 ----------------
  const later = () => { clearTimeout(saveT); saveT = setTimeout(save, 800); }, save = () => { clearTimeout(saveT); if (saveT) { saveT = null; commit(); } };
  /** 改一下 c：记撤销、重画。k 一样的连着改（拖滑块、打字）只算一步 */
  function edit(fn, k = '') {
    fn(); const s = JSON.stringify(c); if (s === last) return;
    if (!(k && k === key && Date.now() - at < 1500)) undo.push([last, !!p.cover]); if (undo.length > 100) undo.shift(); redo = []; last = s; key = k; at = Date.now(); p.cover = c; draw(); later();
  }
  function step(a, b) { if (!a.length) return; b.push([last, !!p.cover]); let had; [last, had] = a.pop(); c = JSON.parse(last); if (had) p.cover = c; else delete p.cover; key = ''; draw(); if (sel && !box[sel]) sel = null; mark(); panel(); later(); }
  const got = () => c.tw?.[V.skin] || {}, tw = () => ((c.tw ??= {})[V.skin] ??= {}), pos = (i) => (((tw().p ??= {})[`${V.base}-${ratio}`] ??= {})[i] ??= {}), sty = (i) => ((tw().s ??= {})[i] ??= {});
  const item = (i) => c.items.find((x) => x.id === i), nameOf = (i) => (i === 'man' && V.base === 'person' ? '人物' : NAME[i] || '一行字'), isText = (i) => i && i !== 'man' && i !== 'shot';

  // ---------------- 画 ----------------
  function paint(r, v, ra) {
    const { css, body, box } = coverParts(v, ra, { asset, whoUrl: (f) => who.url + f }), t = document.createElement('template'); t.innerHTML = `<style>:host{all:initial}${BASE}${css}[class^=k-]>:not(.it){pointer-events:none}.it *{cursor:move}</style>${body}`;
    const old = new Map($$('img', r).map((i) => [i.getAttribute('src'), i])); $$('img', t.content).forEach((i) => { const o = old.get(i.getAttribute('src')); if (o) i.replaceWith(o); }); // 图不重新加载，改字时不闪
    r.replaceChildren(t.content); return box;
  }
  let thumbN = 0, thumbT;
  function draw() {
    V = coverView({ ...p, cover: c }, { total, who }); box = paint(root, V, ratio); fitView();
    $$('[data-k]', el).forEach((b) => b.classList.toggle('on', b.dataset.k === V.skin)); $$('[data-r]', el).forEach((b) => b.classList.toggle('on', b.dataset.r === ratio)); $('[data-a=undo]', el).disabled = !undo.length; $('[data-a=redo]', el).disabled = !redo.length;
    clearTimeout(thumbT); thumbT = setTimeout(async () => { const n = ++thumbN; for (const [k, r] of thumbs) { if (n !== thumbN || !el.isConnected) return; paint(r, coverView({ ...p, cover: { ...c, skin: k } }, { total, who }), 'h'); await new Promise(requestAnimationFrame); } }, 400);
  }
  function fitView() {
    const [W, H] = SIZE[ratio]; z = Math.min((M.clientWidth - 48) / W, (M.clientHeight - 48) / H); PV.style.cssText = `width:${W * z}px;height:${H * z}px`; root.host.style.cssText = `width:${W}px;height:${H}px;transform:scale(${z})`;
    for (const [, , h] of thumbs) h.style.transform = `scale(${h.parentNode.clientWidth / 1920})`; mark();
  }
  const node = (i) => $(`[data-id="${i}"]`, root), inner = (i) => { const n = node(i); return $('.in,.fr', n) || n; };
  /** 选框跟着元素走 */
  function mark() {
    F.classList.toggle('hide', !sel || !box[sel] || !!ta); if (!sel || !box[sel]) return; const b = box[sel], n = inner(sel); b.ow = n.offsetWidth; b.oh = n.offsetHeight;
    F.style.cssText = `left:${b.x * z}px;top:${b.y * z}px;width:${b.ow * b.k * z}px;height:${b.oh * b.k * z}px;transform:rotate(${b.r || 0}deg)`;
  }
  const live = () => { const b = box[sel], n = node(sel); n.style.left = b.x + 'px'; n.style.top = b.y + 'px'; n.style.transform = `scale(${b.k})`; mark(); };
  const select = (i) => { if (i === sel) return; sel = i; mark(); panel(); };
  const keep = (b) => { const d = pos(sel); d.dx = Math.round(b.x - b.x0); d.dy = Math.round(b.y - b.y0); d.k = Math.round(b.k * 1000) / 1000; };

  // ---------------- 点选、拖动、拖角缩放、双击改字 ----------------
  const drag = (e, move) => { let on = false; const a = [e.clientX, e.clientY]; M.setPointerCapture(e.pointerId);
    M.onpointermove = (v) => { const dx = v.clientX - a[0], dy = v.clientY - a[1]; if (!on && Math.hypot(dx, dy) < 4) return; on = true; move(dx, dy); live(); };
    M.onpointerup = M.onpointercancel = () => { M.onpointermove = M.onpointerup = M.onpointercancel = null; if (on) { edit(() => keep(box[sel])); panel(); } }; };
  M.onpointerdown = (e) => {
    if (e.button || e.target === ta) return; if (ta) ta.blur(); const h = e.target.dataset?.c;
    if (h) { // 拖角：对面那个角不动
      const b = { ...box[sel] }, sx = h[0] === '1' ? 1 : -1, sy = h[1] === '1' ? 1 : -1, r = ((b.r || 0) * Math.PI) / 180, w = b.ow * b.k, k0 = b.oh * b.k, rot = (x, y) => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)], [ax, ay] = rot((-sx * w) / 2, (-sy * k0) / 2), A = [b.x + w / 2 + ax, b.y + k0 / 2 + ay], [dx0, dy0] = rot(sx * w, sy * k0), L = Math.hypot(dx0, dy0);
      return drag(e, (dx, dy) => { const q = Math.max(0.2 / b.k, Math.min(5 / b.k, 1 + ((dx / z) * dx0 + (dy / z) * dy0) / (L * L))), o = box[sel]; o.k = b.k * q; o.x = A[0] - ax * q - (w * q) / 2; o.y = A[1] - ay * q - (k0 * q) / 2; });
    }
    const i = e.composedPath().find((n) => n.dataset?.id)?.dataset.id || null; select(i); if (!i) return;
    const b = { ...box[i] }, [W, H] = SIZE[ratio], w = (b.ow * b.k) / 2, k = (b.oh * b.k) / 2; drag(e, (dx, dy) => { box[i].x = Math.max(-w, Math.min(W - w, b.x + dx / z)); box[i].y = Math.max(-k, Math.min(H - k, b.y + dy / z)); }); // 中心不出画面，拖没了找不回来
  };
  M.ondblclick = () => { if (isText(sel)) type(sel); };
  function type(i) {
    const b = box[i], n = inner(i), s = getComputedStyle(n), it = V.items.find((x) => x.id === i), dark = hex(b.c) > '#888888'; mark(); ta = document.createElement('textarea'); ta.className = 'cs-t'; ta.value = it.text; ta.spellcheck = false;
    ta.style.cssText = `left:${b.x * z}px;top:${b.y * z}px;min-width:${Math.max(160, (b.ow * b.k + 40) * z)}px;max-width:${Math.max(200, PV.clientWidth - b.x * z)}px;font:${s.fontWeight} ${Math.min(60, b.F.size * b.k * z)}px/${b.lh || 1.3} ${s.fontFamily};color:${b.c};background:${dark ? '#101218e6' : '#ffffffe6'}`;
    PV.append(ta); node(i).style.visibility = 'hidden'; mark(); ta.focus(); ta.select(); (ta.oninput = () => { ta.style.top = Math.max(0, Math.min(b.y * z, PV.clientHeight - ta.offsetHeight)) + 'px'; })(); // 字多了往上让，不伸出画面
    ta.end = (ok) => { const t = ta; if (!t) return; ta = null; const v = t.value.trim(); t.remove(); node(i).style.visibility = ''; if (ok && v !== it.text && (v || i !== 'title')) edit(() => { if (v) setText(i, v); else drop(i); }); if (!box[sel]) sel = null; mark(); panel(); };
    ta.onblur = () => ta?.end(true);
  }
  const setText = (i, v) => { const it = item(i); it.text = v; delete it.auto; }, drop = (i) => { c.items = c.items.filter((x) => x.id !== i); };

  // ---------------- 右边面板 ----------------
  const R = (l, k, v, a, b, u = '') => `<div class="f"><label>${l}<u>${Math.round(v)}${u}</u></label><input type="range" data-s="${k}" min="${a}" max="${b}" value="${v}"></div>`, C = (l, k, v) => `<div class="f"><label>${l}</label><input type="color" data-c="${k}" value="${hex(v)}"></div>`;
  const textBox = (i) => `<textarea rows="${i === 'title' ? 3 : 2}" data-t="${i}" aria-label="${nameOf(i)}的文字">${esc(V.items.find((x) => x.id === i)?.text)}</textarea>`;
  const cand = () => { const L = titleCandidates(p); return L.length ? `<div class="tip">从钩子、金句和章节里挑的，点一下换上</div><div class="cs-c">${L.map((t) => `<button data-n="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''; };
  const photoUi = () => `${c.cut ? `<div class="cs-b al"><img alt="抠好的人" src="${asset(c.cut.f)}"></div>` : `<p class="tip">选一张半身或上身照，软件把人抠出来放到版式前面。${mb ? `第一次要下载抠图组件（${mb} MB），之后在这台电脑上抠，不联网。` : '在这台电脑上抠，不联网。'}</p>`}
    <div class="acts"><button ${c.cut ? '' : 'class="pri"'} data-a="photo">${c.cut ? '换张照片' : '选照片，自动抠人'}</button><button data-a="png">放抠好的 PNG</button></div>
    <details><summary>${I('right', 14)}自己怎么抠</summary>${GUIDE.map(([t, d]) => `<p><b>${t}</b>${d}</p>`).join('')}<p>放进来时软件会检查有没有透明底，不对会告诉你。</p></details>`;
  let mb = 0; // 抠图组件还要下载多少 MB，0 是装好了
  function panel() {
    const top = side.scrollTop; let h;
    if (!sel) {
      const miss = Object.keys(NAME).filter((k) => !item(k) && !(k === 'shot' && V.base === 'person') && !(k === 'man' && V.base !== 'person' && !who));
      h = `<div class="h">底图</div><div class="seg2"><button data-b="shot" class="${c.base === 'person' ? '' : 'on'}">录屏截图${who ? ' + 小人' : ''}</button><button data-b="person" class="${c.base === 'person' ? 'on' : ''}">真人照片</button></div>
        ${c.base === 'person' ? photoUi() : shotUi()}
        <div class="h">标题</div>${item('title') ? textBox('title') + cand() : '<p class="tip">标题删掉了，可以在下面加回来</p>'}
        <div class="h">配色${got().c ? '<button data-a="c0">恢复</button>' : ''}</div><div class="r3">${COLORS.map(([k, n]) => C(n, k, V.C[k])).join('')}</div>
        <div class="h">加东西</div><div class="acts"><button data-a="add">${I('plus')}一行字</button>${miss.map((k) => `<button data-add="${k}">${I('plus')}${nameOf(k)}</button>`).join('')}</div><p class="tip">点画面里的东西就能改，双击文字直接打字。</p>`;
    } else {
      const b = box[sel], it = V.items.find((x) => x.id === sel), d = got().p?.[`${V.base}-${ratio}`]?.[sel], L = shown(), n = L.indexOf(sel);
      h = `<div class="h">${nameOf(sel)}<button data-a="back">不选</button></div>`;
      if (isText(sel)) h += textBox(sel) + (it.auto ? '<p class="tip">集数跟着合集自动写，改了字就不再跟</p>' : sel === 'badge' && p.series?.n ? '<div class="acts"><button data-a="auto">改回自动写集数</button></div>' : '') + (sel === 'title' ? cand() : '') + `<div class="r2">${C('字色', 'c', b.c)}${C('描边颜色', 'sc', b.sc)}</div>`;
      else if (sel === 'shot') h += shotUi(); else if (V.base === 'person') h += photoUi();
      else h += `<div class="cs-c">${Object.entries(POSES).map(([k, n]) => `<button data-po="${k}" class="${(c.pose || 'point') === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
      if (sel === 'man') h += C('描边颜色', 'sc', b.sc);
      if (sel !== 'shot') h += R('描边粗细', 'sw', b.sw * (sel === 'man' ? 10 : 1), 0, sel === 'man' ? 40 : 24); h += R('大小', 'k', b.k * 100, 20, 300, '%');
      h += `<div class="acts"><button data-z="1" ${n === L.length - 1 ? 'disabled' : ''}>往前一层</button><button data-z="-1" ${n ? '' : 'disabled'}>往后一层</button></div><div class="acts">${d || got().s?.[sel] ? '<button data-a="reset">恢复默认样子</button>' : ''}<button class="dan" data-a="del">${I('trash')}删掉</button></div>`;
    }
    side.innerHTML = h; side.scrollTop = top;
  }
  const shotUi = () => `<div class="cs-b">${c.shot ? `<img alt="现在的底图" src="${asset(c.shot)}">` : ''}</div><div class="acts"><button data-a="frame">换一帧</button><button data-a="best">自动挑</button><button data-a="own">用自己的图</button></div>`;
  const shown = () => c.items.map((x) => x.id).filter((i) => box[i]);

  side.oninput = (e) => {
    const t = e.target, i = sel; if (t.dataset.t) return edit(() => setText(t.dataset.t, t.value), 't' + t.dataset.t);
    if (t.dataset.c) return edit(() => { if (i) sty(i)[t.dataset.c] = t.value; else (tw().c ??= {})[t.dataset.c] = t.value; if (i && t.dataset.c === 'sc' && !box[i].sw) sty(i).sw = i === 'man' ? 1.4 : 6; }, 'c' + i + t.dataset.c);
    if (t.dataset.s) { $('u', t.parentNode).textContent = t.value + (t.dataset.s === 'k' ? '%' : ''); edit(() => { if (t.dataset.s === 'sw') return (sty(i).sw = i === 'man' ? t.value / 10 : +t.value); const b = box[i], k = t.value / 100; b.x += (b.ow * (b.k - k)) / 2; b.y += (b.oh * (b.k - k)) / 2; b.k = k; keep(b); }, 's' + i + t.dataset.s); }
  };
  side.onchange = (e) => { if (e.target.dataset.c || e.target.dataset.s) panel(); };
  el.onclick = guard(async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled || over()) return; const D = b.dataset, i = sel; if (D.k) { edit(() => { if (D.k === (p.cfg.skin || 'blue')) delete c.skin; else c.skin = D.k; }); if (sel && !box[sel]) sel = null; mark(); return panel(); }
    if (D.r) { ratio = D.r; draw(); return panel(); } if (D.n) { edit(() => setText('title', D.n)); return panel(); } if (D.po) { edit(() => (c.pose = D.po)); return panel(); }
    if (D.b) { edit(() => (c.base = D.b)); if (sel && !box[sel]) sel = null; mark(); return panel(); }
    if (D.z) { edit(() => { const L = shown(), o = L[L.indexOf(i) + +D.z], a = c.items.findIndex((x) => x.id === i), n = c.items.findIndex((x) => x.id === o); [c.items[a], c.items[n]] = [c.items[n], c.items[a]]; }); return panel(); }
    if (D.add) { edit(() => { const it = defaultCover(p).items.find((x) => x.id === D.add) || { id: D.add, text: D.add === 'badge' ? '角标' : '小标' }; if (D.add === 'shot') c.items.unshift(it); else if (D.add === 'man') c.items.splice(c.items[0]?.id === 'shot' ? 1 : 0, 0, it); else c.items.push(it); }); return select(D.add); }
    const A = { end, undo: () => step(undo, redo), redo: () => step(redo, undo), out, back: () => select(null), frame: frameUi, best: () => useFrame(), own: () => pickImg('shot'), photo: () => pickImg('auto'), png: () => pickImg('png'),
      c0: () => { edit(() => delete got().c); panel(); }, auto: () => { edit(() => { const it = item('badge'); delete it.text; it.auto = true; }); panel(); }, reset: () => { edit(() => { delete got().s?.[i]; delete got().p?.[`${V.base}-${ratio}`]?.[i]; }); panel(); }, del,
      add: () => { const n = 'x' + Date.now().toString(36), used = c.items.map((x) => x.n); let k = 0; while (used.includes(k)) k++; edit(() => c.items.push({ id: n, text: '写点什么', n: k })); select(n); } }[D.a];
    return A?.();
  });
  const del = () => { if (!sel) return; const i = sel; edit(() => drop(i)); sel = null; mark(); panel(); };

  // ---------------- 换底图、换人 ----------------
  const wait = async (f) => { el.classList.add('load'); try { return await f(); } finally { el.classList.remove('load'); } };
  async function useFrame(t) { const f = await wait(() => api('coverframe', { id, p, t })); edit(() => { c.shot = f.file; c.t = f.t; }); panel(); }
  function frameUi() {
    const d = dialog(`<h2>选一帧当底图</h2><video id="cfv" muted preload="auto" src="/p/${encodeURIComponent(id)}/work/proxy.mp4"></video><input type="range" id="cfr" min="0" max="${p.dur}" step="0.1" value="${c.t || 0}" aria-label="第几秒"><div class="foot"><span class="l tip" id="cft"></span><button data-x>取消</button><button class="pri" id="cfo">用这一帧</button></div>`, true), v = $('#cfv', d), r = $('#cfr', d);
    const show = () => { v.currentTime = +r.value; $('#cft', d).textContent = `原片 ${Math.floor(r.value / 60)} 分 ${(r.value % 60).toFixed(1)} 秒`; }; r.oninput = show; show(); r.focus(); $('#cfo', d).onclick = guard(async () => { close(); await useFrame(+r.value); });
  }
  const pickImg = (kind) => { pickEl.value = ''; pickEl.onchange = guard(() => pickEl.files[0] && photo(pickEl.files[0], kind)); pickEl.click(); };
  /** kind：shot 当底图；auto 自动抠人，图本来就透明的直接用；png 只收抠好的 */
  async function photo(file, kind) {
    const bm = await createImageBitmap(file).catch(() => { throw new Error('这张图片打不开。苹果手机的 HEIC 照片要先转成 JPG'); }), k = Math.min(1, 2600 / Math.max(bm.width, bm.height)), cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }); cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k); g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, cv.width, cv.height);
    const W = cv.width, H = cv.height, up = async (png) => (await wait(() => api('coverphoto', { id, data: cv.toDataURL(png ? 'image/png' : 'image/jpeg', 0.94) }))).file;
    if (kind === 'shot') { const f = await up(file.type === 'image/png'); edit(() => { c.shot = f; delete c.t; }); return panel(); }
    const a = g.getImageData(0, 0, W, H).data; let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (a[(y * W + x) * 4 + 3] < 24) n++; else { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (n > W * H * 0.02 && x1 > x0) { // 本来就是抠好的：裁掉四周空的
      const w = x1 - x0 + 1, h = y1 - y0 + 1, im = g.getImageData(x0, y0, w, h); cv.width = w; cv.height = h; g.putImageData(im, 0, 0); const f = await up(true); edit(() => { c.base = 'person'; c.cut = { f, w, h }; }); panel(); return toast('放好了，拖一拖调位置');
    }
    if (kind === 'png') throw new Error('这张图没有透明的地方，还没抠过。点“选照片，自动抠人”，让软件来抠');
    if (mb) await new Promise((ok) => { const d = dialog(`${X()}<h2>先下载抠图组件</h2><p>要下载 ${mb} MB，只下这一次。下好以后抠图都在这台电脑上做，照片不会传出去。</p><p class="tip">不想下载，可以先在手机或别的软件里抠好，再点“放抠好的 PNG”。</p><div class="foot"><button data-x>先不下</button><button class="pri" id="cgo">下载并抠图</button></div>`); $('#cgo', d).onclick = () => { close(); ok(); }; });
    const f = await up(false), r = await run('抠出照片里的人', (await api('covercut', { id, file: f })).job); mb = 0; edit(() => { c.base = 'person'; c.cut = r; }); panel(); toast('抠好了，拖一拖调位置');
  }

  // ---------------- 导出、关掉、快捷键 ----------------
  async function out() {
    save(); const { files } = await run('导出封面', (await api('coverexport', { id, p: { ...p, cover: c }, total })).job);
    const d = dialog(`${X()}<h2>封面导出好了</h2>${files.map((f) => `<p>${esc(f.split(/[\\/]/).pop())}</p>`).join('')}<div class="foot"><button id="cfd">${I('folder')}打开文件夹</button><button class="pri" data-x>好</button></div>`); $('#cfd', d).onclick = guard(() => api('show', { file: files[0] }));
  }
  let done; const over = () => !$('#mask').classList.contains('hide');
  function end() { ta?.end(true); save(); clearTimeout(thumbT); ro.disconnect(); for (const [n, f] of EV) removeEventListener(n, f, true); behind.forEach(([e, v]) => (e.inert = v)); el.remove(); done(); }
  const onKey = (e) => {
    if (over() || e.key === 'F1') return; e.stopImmediatePropagation(); const typing = /TEXTAREA|SELECT/.test(e.target.tagName) || e.target === ta, k = e.key.toLowerCase();
    if (e.isComposing) return; if (e.target === ta) { if (k === 'escape') { e.preventDefault(); ta.end(false); } else if (k === 'enter' && !e.shiftKey) { e.preventDefault(); ta.end(true); } return; }
    if (k === 'escape') { e.preventDefault(); if (typing) e.target.blur(); else if (sel) select(null); else end(); } else if (typing) return; else if (e.ctrlKey && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); step(redo, undo); } else if (e.ctrlKey && k === 'z') { e.preventDefault(); step(undo, redo); } else if (k === 'delete' || k === 'backspace') del();
  };
  const onDrop = (e) => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'drop' && e.dataTransfer.files[0] && !over()) guard(photo)(e.dataTransfer.files[0], c.base === 'person' ? 'auto' : 'shot'); };
  const EV = [['keydown', onKey], ['dragenter', onDrop], ['dragover', onDrop], ['drop', onDrop]]; for (const [n, f] of EV) addEventListener(n, f, true);
  const ro = new ResizeObserver(fitView);
  draw(); panel(); ro.observe(M);
  document.fonts.ready.then(mark); api('covercomp').then((r) => { mb = r.ok ? 0 : r.mb; if (!sel && c.base === 'person') panel(); }).catch(() => {});
  guard(async () => { try { if (!c.shot) { const f = await api('coverframe', { id, p }); c.shot = f.file; c.t = f.t; last = JSON.stringify(c); draw(); panel(); } } finally { el.classList.remove('load'); } })();
  return new Promise((r) => (done = r));
}
