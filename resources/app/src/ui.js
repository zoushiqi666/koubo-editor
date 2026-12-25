// 口播剪辑台 · 界面
import { edl, setOrder, capAt, anchor, textOf, outToSrc, srcToOut, zoomRange, zoomFrom, camAt, regionOf, followToOut, autoZooms, autoWides, fitBox, cropsOf, burnShown, setSkin, touchedOf, swapWord, fixesOf, r3 } from '/src/core.mjs';
import { ICONS, icon } from '/icons.mjs';
import { I } from '/src/uicons.mjs';
import { openCover } from '/src/coverui.js';
import { whoPick, editWho } from '/src/whoui.js';
import { HELP, GROUPS, KEYS, GUIDE } from '/src/help.mjs';
import { typePick, wizard, seriesCards, bindSeries, seriesBar } from '/src/seriesui.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (t, d = 1) => { t = +Math.max(0, t).toFixed(d); const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(d).padStart(d ? 3 + d : 2, '0')}`; };
const mb = (n) => (n > 1073741824 ? (n / 1073741824).toFixed(1) + ' GB' : Math.max(1, Math.round(n / 1048576)) + ' MB');
const api = async (n, b = {}) => { const r = await (await fetch('/api/' + n, { method: 'POST', headers: { 'x-kb': '1' }, body: JSON.stringify(b) })).json(); if (r.error) throw new Error(r.error); return r; };
let toastT; /** 底部通知。k：不写是做好了，'tip' 是提醒，true 是出错 */
const toast = (m, k) => { const t = $('#toast'); t.innerHTML = I(k === true ? 'warn' : k ? 'info' : 'check', 22) + `<span>${esc(m)}</span>`; t.className = 'on ' + (k === true ? 'bad' : k ? 'tip2' : 'ok'); clearTimeout(toastT); toastT = setTimeout(() => (t.className = ''), k === true ? 9000 : 4500); };
const guard = (f) => async (...a) => { try { return await f(...a); } catch (e) { toast(e.message, true); } };
const q = (k) => `<i class="q" data-h="${k}"></i>`; // 小问号
let BOOT = {};

// ---------------- 弹窗 ----------------
function dialog(html, wide) { const m = $('#mask'); m.innerHTML = `<div class="dlg${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div>`; m.classList.remove('hide'); const d = m.firstChild; $$('[data-x]', d).forEach((b) => (b.onclick = close)); return d; }
const X = () => `<button class="ghost ic dx" data-x aria-label="关掉" data-tip="关掉　Esc">${I('x')}</button>`; // 弹窗右上角的叉
const close = () => { $('#mask').classList.add('hide'); $('#mask').innerHTML = ''; };
const say = (s) => { s = Math.max(5, Math.round(s / 5) * 5); return s < 60 ? s + ' 秒' : `${Math.floor(s / 60)} 分${s % 60 ? ` ${s % 60} 秒` : ''}`; };
const remain = (j) => (j.left > 1 ? `　还剩约 ${fmt(j.left, 0)}` : '');
/** 显示任务进度，完成后返回结果 */
async function run(title, n) {
  const d = dialog(`<h2>${esc(title)}</h2><div id="js"></div><div class="pg"><i style="width:0"></i></div><pre id="jl"></pre><div class="foot"><button id="jc">取消</button></div>`), t0 = Date.now();
  $('#jc', d).onclick = () => { api('cancel', { n }); $('#jc', d).disabled = true; };
  for (;;) {
    const j = await api('job', { n });
    $('#js', d).textContent = `${j.step}${j.pct ? '　' + Math.round(j.pct) + '%' : ''}　已用 ${fmt((Date.now() - t0) / 1000, 0)}${remain(j)}`; $('.pg i', d).style.width = (j.all ?? j.pct) + '%'; $('#jl', d).textContent = j.log.join('\n');
    if (j.done) { close(); if (j.err) throw new Error(j.err); return j.result; }
    await new Promise((r) => setTimeout(r, 400));
  }
}
function menu(x, y, items) { // [图标, 名字, 做什么, 危险?]，null 是分隔线
  $('.menu')?.remove(); const m = document.createElement('div'); m.className = 'menu'; m.innerHTML = items.map((i, n) => (i ? `<button data-n="${n}" class="${i[3] ? 'dan' : ''}">${I(i[0])}${i[1]}</button>` : '<hr>')).join(''); document.body.append(m);
  m.style.left = Math.min(x, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = Math.min(y, innerHeight - m.offsetHeight - 8) + 'px';
  $$('button', m).forEach((b) => (b.onclick = () => { m.remove(); items[+b.dataset.n][2](); })); $('button', m).focus();
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.menu')) $('.menu')?.remove(); }, true);

// ---------------- 悬停说明、帮助面板、新手引导 ----------------
let tipT, tipEl = null; const tipOff = () => { clearTimeout(tipT); tipEl = null; $('#tipbox').className = ''; };
document.addEventListener('pointerover', (e) => {
  const el = e.target.closest?.('[data-h],[data-tip]'); if (el === tipEl) return; tipOff(); if (!el) return; tipEl = el;
  tipT = setTimeout(() => { if (!el.isConnected) return; const h = HELP[el.dataset.h], b = $('#tipbox'); b.innerHTML = h ? `<b>${esc(h.t)}</b><span>${esc(h.d)}</span>${h.k ? `<em>${esc(h.k)}</em>` : ''}` : esc(el.dataset.tip);
    const r = el.getBoundingClientRect(), w = b.offsetWidth, k = b.offsetHeight; b.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; b.style.top = (r.bottom + k + 12 < innerHeight ? r.bottom + 7 : Math.max(8, r.top - k - 7)) + 'px'; b.className = 'on'; }, el.classList.contains('q') ? 80 : 450);
});
document.addEventListener('pointerdown', tipOff, true); document.addEventListener('wheel', tipOff, { capture: true, passive: true });
document.addEventListener('click', (e) => { const el = e.target.closest('.q'); if (el) { e.preventDefault(); e.stopPropagation(); help(el.dataset.h); } }, true);
function help(key) {
  const h = $('#help'); h.classList.remove('hide');
  h.innerHTML = `<div class="hd"><div><h2>使用帮助</h2><button class="ghost ic" id="hx" aria-label="关闭帮助">${I('x')}</button></div><label class="find">${I('search')}<input id="hq" placeholder="搜功能，例如 字幕、标黄、剪映"></label></div><div class="bd"></div>`;
  const draw = () => {
    const w = $('#hq', h).value.trim(), hit = (x) => !w || (x.t + x.d).includes(w);
    $('.bd', h).innerHTML = (w ? '' : `<div class="acts"><button id="hg">${I('compass')}重看新手引导</button><button id="hl">${I('doc')}更新日志</button></div>`)
      + (GROUPS.map(([g, n]) => { const L = Object.entries(HELP).filter(([, x]) => x.g === g && hit(x)); return L.length ? `<h3>${n}</h3>` + L.map(([k, x]) => `<details id="h-${k}" ${w || k === key ? 'open' : ''}><summary>${I('right', 14)}${esc(x.t)}</summary><p>${esc(x.d)}${x.k ? '<br>' + esc(x.k) : ''}</p></details>`).join('') : ''; }).join('') || '<p class="tip" style="padding-top:20px">没找到。换个词试试，例如“字幕”“导出”。</p>')
      + (w ? '' : `<h3>快捷键</h3><div class="ks">${KEYS.map(([k, t]) => `<kbd>${k}</kbd><span>${t}</span>`).join('')}</div>`);
    if ($('#hg', h)) $('#hg', h).onclick = () => { if (!ID) return toast('先打开一个工程，再看引导', 'tip'); h.classList.add('hide'); guide(); };
    if ($('#hl', h)) $('#hl', h).onclick = guard(async () => dialog(`<h2>更新日志</h2><pre style="max-height:60vh">${esc((await api('log')).text)}</pre><div class="foot"><button class="pri" data-x>关闭</button></div>`));
  };
  $('#hx', h).onclick = () => h.classList.add('hide'); $('#hq', h).oninput = draw; draw();
  if (key) $('#h-' + key, h)?.scrollIntoView({ block: 'center' }); else $('#hq', h).focus();
}
function guide() {
  const g = $('#guide'), L = GUIDE.filter(([s]) => { const e = $(s); return e && e.offsetParent !== null; }); let n = 0; stop(); g.classList.remove('hide');
  const end = () => { g.classList.add('hide'); g.innerHTML = ''; api('settings', { guided: true }); };
  const draw = () => {
    const [s, t, d] = L[n], r = $(s).getBoundingClientRect(), W = 310, H = 170, x = r.right + W + 24 < innerWidth ? r.right + 14 : r.left - W - 24 > 0 ? r.left - W - 14 : Math.max(12, Math.min(innerWidth - W - 12, r.left + r.width / 2 - W / 2));
    const side = x >= r.right || x + W <= r.left, y = side ? Math.max(12, Math.min(innerHeight - H - 12, r.top + 20)) : r.top > H + 24 ? r.top - H - 14 : r.bottom + H + 14 < innerHeight ? r.bottom + 14 : r.top + 30;
    g.innerHTML = `<div class="hole" style="left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px"></div><div class="gc" style="left:${x}px;top:${y}px"><b>${esc(t)}</b><p>${esc(d)}</p><div class="ft"><span>${n + 1} / ${L.length}</span><button class="ghost" id="g0">跳过</button>${n ? '<button id="g1">上一步</button>' : ''}<button class="pri" id="g2">${n === L.length - 1 ? '开始用' : '下一步'}</button></div></div>`;
    $('#g0').onclick = end; if (n) $('#g1').onclick = () => { n--; draw(); }; $('#g2').onclick = () => (++n < L.length ? draw() : end()); $('#g2').focus();
  }; draw();
}

// ---------------- 深色浅色、设置 ----------------
let TC = {};
function theme(t) { document.documentElement.dataset.theme = t; const c = getComputedStyle(document.documentElement); TC = new Proxy({}, { get: (o, k) => (o[k] ||= c.getPropertyValue('--' + k).trim()) }); $('#bTheme').innerHTML = I(t === 'dark' ? 'sun' : 'moon', 17); $('#bTheme').dataset.tip = t === 'dark' ? '换成浅色' : '换成深色'; if (ID) draw(); }
$('#bTheme').onclick = guard(async () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; theme(t); tipOff(); await api('settings', { theme: t }); });
$('#bHelp').onclick = () => ($('#help').classList.contains('hide') ? help() : $('#help').classList.add('hide'));
$('#bSet').onclick = guard(async () => {
  const b = await api('boot'), d = dialog(`<h2>设置</h2><div class="f"><label>工程放在哪${q('where')}</label><div class="pk"><input id="s1" value="${esc(b.projectsDir || '')}"><button id="s2">选择</button></div></div><label class="ck"><input type="checkbox" id="s3" checked>把现有的工程一起搬过去</label><div class="acts"><button id="s4">保存位置</button><button id="s5">打开文件夹</button></div><div class="h">渲染方式${q('gpu')}</div><select id="s7" aria-label="渲染方式"><option value="gpu">显卡${b.gpu ? '（默认）' : '（没检测到可用的 NVIDIA 显卡）'}</option><option value="cpu">处理器</option></select><div class="h">运行环境</div><p class="tip">渲染、剪切要用的组件装在 ${esc(b.runtime)}，换新版软件接着用，不用重下。装了新显卡，或者导出报错时，可以重新检查。</p><div class="acts"><button id="s6">重新检查</button><button id="s8">打开文件夹</button></div><div class="h">备用渲染组件${q('spare')}</div>${b.spare ? '<p class="tip">已经装好。软件自己画不出画面时，会自动用它。</p>' : '<p class="tip">可以不装。只有导出时提示“画面没画出来”，才需要它。</p><div class="acts"><button id="s9">下载并安装（约 165 MB）</button></div>'}<div class="foot"><span class="tip l">版本 ${esc(b.version)}</span><button id="s10">高级</button><button class="pri" data-x>关闭</button></div>`);
  $('#s2', d).onclick = guard(async () => { const f = (await api('pick', { kind: 'dir' })).files[0]; if (f) $('#s1', d).value = f; });
  $('#s4', d).onclick = guard(async () => { const dir = $('#s1', d).value.trim(), move = $('#s3', d).checked; if (dir === b.projectsDir) return toast('位置没变', 'tip'); if (move && !(await draftWarn((await api('home')).projects.map((x) => x.id), '搬走'))) return; 
    if (ID) { stop(); await settle(); $('#stage').innerHTML = ''; frames = {}; } let job; try { job = (await api('setdir', { dir, move })).job; } catch (e) { if (ID) { buildStage(); seek(now); } throw e; } // 没搬成就接着剪
    ID = null; const r = await run('设置工程位置', job).catch((e) => { home(); throw e; }); toast(r.n ? `搬了 ${r.n} 个工程` : '位置已保存'); home(); });
  $('#s7', d).value = b.gpu && b.settings.render !== 'cpu' ? 'gpu' : 'cpu'; $('#s7', d).disabled = !b.gpu; $('#s7', d).onchange = guard(async (e) => { await api('settings', { render: e.target.value }); toast(e.target.value === 'gpu' ? '以后用显卡渲染' : '以后用处理器渲染'); });
  $('#s10', d).onclick = guard(advUi); $('#s5', d).onclick = guard(() => api('play', { file: b.projectsDir })); if ($('#s9', d)) $('#s9', d).onclick = guard(async () => { await run('安装备用渲染组件', (await api('install', { spare: true })).job); toast('备用渲染组件装好了'); }); $('#s8', d).onclick = guard(() => api('play', { file: b.runtime })); $('#s6', d).onclick = guard(async () => { const r = await run('检查运行环境', (await api('check')).job); if (r.ready) toast('都齐了'); else start(); });
});

// ---------------- 第一次打开 ----------------
async function start() {
  BOOT = await api('boot'); theme(BOOT.settings.theme === 'light' ? 'light' : 'dark'); $('#ver').textContent = BOOT.version; panes();
  if (!BOOT.projectsDir) return firstDir(); if (!BOOT.ready) return firstEnv(); watch(); return home();
}
const setupPage = (html) => { bars(false); $('#edit').classList.add('hide'); const h = $('#home'); h.classList.remove('hide'); h.innerHTML = `<div class="setup"><div class="bx">${html}</div></div>`; return h; };
function firstDir() {
  const h = setupPage(`<h1>先选个地方放工程</h1><p class="sub">剪辑进度、成片都存在这里。它和软件分开放，以后换新版软件不会丢。</p><div class="f"><div class="pk"><input id="d1" value="${esc(BOOT.suggest)}" aria-label="工程文件夹"><button id="d2">选择</button></div></div>${BOOT.old.length ? `<label class="ck"><input type="checkbox" id="d3" checked>把旧版的 ${BOOT.old.length} 个工程搬过来</label>` : ''}<div class="acts" style="margin-top:18px"><button class="pri" id="d4">就放这里</button></div>`);
  $('#d2', h).onclick = guard(async () => { const f = (await api('pick', { kind: 'dir' })).files[0]; if (f) $('#d1', h).value = f; });
  $('#d4', h).onclick = guard(async () => { await run('设置工程位置', (await api('setdir', { dir: $('#d1', h).value, move: !!$('#d3', h)?.checked })).job); start(); });
}
async function firstEnv() {
  setupPage('<h1>正在检查运行环境</h1><p class="sub">第一次用要看看这台电脑缺什么，要十几秒。</p>');
  let r; try { r = await run('检查运行环境', (await api('check')).job); } catch (e) { r = { err: e.message }; } if (r.ready) return start();
  const h = setupPage(r.err ? `<h1>检查没成功</h1><p class="sub">${esc(r.err)}</p><button class="pri" id="e1">再试一次</button>` : `<h1>还差几个组件</h1><p class="sub">一共要下载约 ${r.need.reduce((a, x) => a + x.mb, 0)} MB，只需要一次。装在你的 Windows 用户文件夹里，以后换新版软件接着用。不要管理员权限，不改系统设置。</p>${r.need.map((x) => `<div class="nd"><b>${esc(x.name)}</b><i>${x.mb} MB</i><span>${esc(x.use)}</span></div>`).join('')}<div class="acts" style="margin-top:18px"><button class="pri" id="e2">${I('down')}下载并安装</button></div><p class="tip">官方来源优先，连不上会换国内镜像，每个文件都核对校验值。中途断了，再点一次会接着下。</p>`);
  if ($('#e1', h)) $('#e1', h).onclick = firstEnv; if ($('#e2', h)) $('#e2', h).onclick = guard(async () => { await run('安装运行环境', (await api('install')).job); toast('都齐了'); start(); });
}

// ---------------- 首页 ----------------
let HOME = null, picked = null, sizes = {};
const ctx = () => ({ api, dialog, close, run, toast, guard, esc, fmt, mb, I, X, q, menu, $, $$, BOOT, HOME, home, open, skinPick, watch, rename, removeUi }); // 给合集界面用
const bars = (edit) => { $('#gHome').classList.toggle('hide', edit); $('#gEdit').classList.toggle('hide', !edit); $('#gOut').classList.toggle('hide', !edit); };
async function home() {
  stop(); hush(); review.end(); $('#fix').classList.add('hide'); clearTimeout(jyT); ID = null; picked = null; bars(false); $('#stage').innerHTML = ''; frames = {}; $('#edit').classList.add('hide'); const h = $('#home'); h.classList.remove('hide');
  HOME = await api('home'); const last = HOME.projects[0], way = (k, ic, t, d, m) => `<button class="way${m ? ' main' : ''}" data-w="${k}"><span class="wi">${I(ic, 21)}</span><b>${t}</b><span>${d}</span></button>`;
  h.innerHTML = `<h1>新建工程</h1>
  <div class="ways">${way('draft', 'cut', '从剪映草稿新建', '剪辑点和字幕一起带进来', 1)}${way('video', 'video', '导入视频', '有没有字幕都行，自动剪好')}${way('kit', 'box', '工具包作品', '以前用口播工具包做的')}<div class="dz">${I('down', 24)}<span><b>拖到这里就能导入${q('drop')}</b>视频、SRT 字幕、剪映草稿文件夹都行</span></div></div>${last ? lastCard(last) : ''}${seriesCards(HOME)}
  <div class="phead"><h2>我的工程</h2><span class="n">${HOME.projects.filter((p) => !p.series).length} 个</span><span class="grow"></span>${HOME.projects.length ? `<label class="find">${I('search')}<input id="pq" placeholder="搜索工程"></label><select id="ps" aria-label="排序"><option value="time">最近修改</option><option value="name">按名字</option><option value="dur">按时长</option><option value="size">按占用空间</option></select><button id="pm">${I('select')}多选</button>` : ''}</div><div id="pg"></div>`;
  if (last) { const go = (f) => guard(async () => { await open(last.id); if ($('#mask').classList.contains('hide')) f?.(); }); $('#l0').onclick = $('#l1').onclick = go(); if ($('#l2')) $('#l2').onclick = go(() => review.go()); $('#l3').onclick = go(() => $('#bOut').click()); }
  bindSeries(ctx(), h);
  $$('[data-w]', h).forEach((b) => (b.onclick = guard(() => create(b.dataset.w))));
  if ($('#pq')) { $('#pq').oninput = cards; $('#ps').value = BOOT.settings.sort || 'time'; $('#ps').onchange = () => { BOOT.settings.sort = $('#ps').value; api('settings', { sort: BOOT.settings.sort }); cards(); }; $('#pm').onclick = () => { picked = picked ? null : new Set(); cards(); }; }
  cards(); api('sizes').then((s) => { sizes = s; if (!ID) cards(); }).catch(() => {});
}
const lastCard = (p) => `<section class="last"><button class="lc" id="l0" aria-label="打开 ${esc(p.name)}">${I('film', 34)}<img alt="" src="/p/${encodeURIComponent(p.id)}/cover?${Math.round(p.time)}" onerror="this.remove()"></button><div class="li"><span class="lk">继续上次</span><h2>${esc(p.name)}</h2><div class="ls"><div><b class="${p.left ? 'y' : ''}">${p.left || '看完了'}</b><span>${p.left ? '句标黄待看' : '标黄的句子'}</span></div><div><b>${p.out ? fmt(p.out, 0) : '--'}</b><span>成片时长</span></div><div><b>${fmt(p.dur, 0)}</b><span>原片时长</span></div><div><b>${esc(BOOT.skins.find((s) => s.id === p.skin)?.name || '')}</b><span>成片样式</span></div></div><div class="acts"><button class="pri" id="l1">${I('play', 15)}继续剪</button>${p.left ? `<button id="l2">${I('checks', 15)}快速审核</button>` : ''}<button id="l3">${I('out', 15)}导出</button></div></div></section>`;
function cards() {
  const g = $('#pg'); if (!g) return; if (!HOME.projects.length) { g.innerHTML = `<div class="empty">${I('film', 34)}<b>还没有工程，三步就能出片</b><span>1. 把视频拖进来，软件自动拿到文字、剪好　→　2. 看一眼标黄的句子　→　3. 导出</span></div>`; return; }
  const w = $('#pq').value.trim(), k = $('#ps').value, L = HOME.projects.filter((p) => (w ? p.name.includes(w) : !p.series)).sort((a, b) => (k === 'name' ? a.name.localeCompare(b.name, 'zh') : k === 'dur' ? b.dur - a.dur : k === 'size' ? (sizes[b.id]?.all || 0) - (sizes[a.id]?.all || 0) : b.time - a.time));
  const day = (t) => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d === 0 ? '今天 ' + new Date(t).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : d === 1 ? '昨天' : new Date(t).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }); };
  g.innerHTML = `<div class="pgrid${L.length < 5 ? ' few' : ''}">${L.map((p) => `<div class="pcard${picked?.has(p.id) ? ' on' : ''}" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(p.name)}"><div class="cv">${I('film', 26)}<img alt="" loading="lazy" src="/p/${encodeURIComponent(p.id)}/cover?${Math.round(p.time)}" onerror="this.remove()">${picked ? `<span class="pk1">${I('check', 14)}</span>` : ''}${p.left ? `<span class="lf">${p.left} 句待看</span>` : ''}<span class="du">${fmt(p.dur, 0)}</span></div><div class="bd"><b>${esc(p.name)}</b><span class="mt">${day(p.time)}　${p.n} 句${sizes[p.id] ? '　' + mb(sizes[p.id].all) : ''}</span><button class="ghost ic mo" aria-label="更多操作">${I('more')}</button></div></div>`).join('') || (w ? '<div class="tip">没有叫这个名字的工程</div>' : '<div class="tip">现在的工程都在上面的合集里</div>')}</div>`
    + (picked ? `<div class="selbar"><b>选了 ${picked.size} 个</b><button class="ghost" id="b1">${picked.size === L.length ? '全不选' : '全选'}</button><span class="grow"></span><button id="b2">${I('clean')}清理缓存</button><button class="dan" id="b3">${I('trash')}删除</button><button class="ghost" id="b4">退出多选</button></div>` : '');
  $$('.pcard', g).forEach((c) => {
    const p = HOME.projects.find((x) => x.id === c.dataset.id), go = () => { if (picked) { picked.has(p.id) ? picked.delete(p.id) : picked.add(p.id); return cards(); } guard(open)(p.id); };
    const more = (e) => { e.preventDefault(); e.stopPropagation(); const z = sizes[p.id]; menu(e.clientX || c.getBoundingClientRect().right - 40, e.clientY || c.getBoundingClientRect().bottom, [['play', '打开', () => guard(open)(p.id)], ['pen', '重命名', () => rename(p.id, p.name)], ['copy', '复制一份', guard(async () => { await run('复制工程', (await api('copy', { id: p.id })).job); home(); })], ['folder', '打开所在文件夹', () => api('play', { file: HOME.projectsDir + '\\' + p.id })], ['clean', `清理缓存${z ? '（' + (z.cache ? mb(z.cache) : '没有') + '）' : ''}`, () => cleanUp([p.id])], null, ['trash', '删除', () => removeUi([p.id]), true]]); };
    c.onclick = go; c.onkeydown = (e) => { if (e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); } if (e.target === c && e.key === 'Delete') guard(removeUi)([p.id]); }; c.oncontextmenu = more; $('.mo', c).onclick = more;
  });
  if (picked) { $('#b1').onclick = () => { picked = picked.size === L.length ? new Set() : new Set(L.map((p) => p.id)); cards(); }; $('#b2').onclick = () => (picked.size ? cleanUp([...picked]) : toast('先点选工程', 'tip')); $('#b3').onclick = () => (picked.size ? guard(removeUi)([...picked]) : toast('先点选工程', 'tip')); $('#b4').onclick = () => { picked = null; cards(); }; }
}
function rename(id, name) {
  const d = dialog(`<h2>重命名</h2><div class="f"><input id="rn" value="${esc(name)}" maxlength="60"></div><div class="foot"><button data-x>取消</button><button class="pri" id="go">保存</button></div>`), i = $('#rn', d); i.focus(); i.select();
  const go = guard(async () => { const v = i.value.trim(); if (!v) return toast('名字不能空着', true); if (ID === id) { P.name = v; snap = JSON.stringify(P); $('#nm').textContent = v; await api('save', { id, p: P }); close(); } else { await api('rename', { id, name: v }); close(); home(); } }); $('#go', d).onclick = go; i.onkeydown = (e) => { if (e.key === 'Enter') go(); };
}
const cleanUp = guard(async (ids) => { const n = ids.reduce((a, i) => a + (sizes[i]?.cache || 0), 0); await api('clean', { ids }); toast(n ? `清掉了 ${mb(n)}，工程和成片都还在` : '没有可清理的缓存', n ? '' : 'tip'); home(); });
/** 有剪映草稿在用就先提醒；返回要不要继续 */
async function draftWarn(ids, verb) {
  const u = await api('usage', { ids }), names = [...new Set(Object.values(u).flat())]; if (!names.length) return true;
  return new Promise((ok) => { const d = dialog(`<h2>有剪映草稿还在用</h2><p>${verb}以后，这 ${names.length} 个剪映草稿会缺素材：</p><p>${names.map((n) => `“${esc(n)}”`).join('、')}</p><p class="tip">如果还要用，先在剪映里导出成片，或者${verb}后重新导出一次草稿。</p><div class="foot"><button id="n0">先不${verb}</button><button class="dan" id="n1">仍然${verb}</button></div>`); $('#n0', d).onclick = () => { close(); ok(false); }; $('#n1', d).onclick = () => { close(); ok(true); }; });
}
async function removeUi(ids) {
  if (!(await draftWarn(ids, '删除'))) return; const names = ids.map((i) => HOME.projects.find((p) => p.id === i)?.name || i), n = ids.reduce((a, i) => a + (sizes[i]?.all || 0), 0);
  const d = dialog(`<h2>删除${ids.length > 1 ? ` ${ids.length} 个工程` : `“${esc(names[0])}”`}？</h2>${ids.length > 1 ? `<p>${names.map(esc).join('、')}</p>` : ''}<p class="tip">会放进 Windows 回收站${n ? `，共 ${mb(n)}` : ''}，删错了可以还原。里面的成片也会一起删，原始视频不会动。</p><div class="foot"><button data-x>取消</button><button class="dan" id="go">${I('trash')}删除</button></div>`);
  $('#go', d).onclick = guard(async () => { $('#go', d).disabled = true; try { await api('remove', { ids }); toast('已放进回收站'); } finally { close(); home(); } });
}
/** 样式小图，点了选哪套由调用的地方接 [data-skin] */
const skinPick = (cur) => `<div class="skins">${BOOT.skins.map((s) => `<button class="skin${s.id === cur ? ' on' : ''}" data-skin="${s.id}" data-tip="${esc(s.tag)}"><img src="/src/skins/${s.id}.jpg" alt=""><b>${esc(s.name)}</b></button>`).join('')}</div>`;
async function create(from, pre = {}) {
  const r = HOME || (HOME = await api('home'));
  let skin = BOOT.settings.skin || r.templates.find((t) => t.name === BOOT.settings.template)?.skin || 'blue';
  let tpl = r.templates.some((t) => t.name === BOOT.settings.template) ? BOOT.settings.template : r.templates.find((t) => /默认/.test(t.name))?.name || r.templates[0].name;
  const T = `${from === 'kit' ? '' : `<div class="f"><label>视频类型${q('type')}</label>${typePick(r.templates, tpl)}</div>`}<div class="f"><label>成片样式${q('skin')}</label>${skinPick(skin)}</div><div class="f"><label>工程名（不填就用文件名）</label><input id="cn"></div><div class="foot"><button data-x>取消</button><button class="pri" id="go">开始</button></div>`;
  const path = (id, label, kind, v) => `<div class="f"><label>${label}</label><div class="pk"><input id="${id}" value="${esc(v || '')}" placeholder="点右边选择，或把路径粘贴进来"><button data-k="${kind}" data-to="${id}">选择</button></div></div>`;
  let d;
  if (from === 'video') d = dialog(`<h2>导入视频</h2>${path('cv1', '口播视频', 'video', pre.video)}${path('cs1', `字幕文件（SRT），没有就空着${q('srtfrom')}`, 'srt', pre.srt)}<p class="tip" style="margin-top:-6px">空着时软件自己判断：画面上有字幕就读出来，没有就听声音识别。</p><label class="ck"><input type="checkbox" id="cs">不要文字，只剪停顿</label>${T}`);
  else if (from === 'draft') { const L = await api('drafts'); d = dialog(`<h2>从剪映草稿新建${q('draft')}</h2><div class="tip">先把剪映里的草稿关掉再选。</div><div class="f"><label>本机草稿</label><select id="dl"><option value="">（手动选文件夹）</option>${L.map((x) => `<option value="${esc(x.dir)}">${esc(x.name)}　${new Date(x.time).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}</option>`).join('')}</select></div>${path('cd1', '草稿文件夹', 'dir', pre.dir)}${T}`); $('#dl', d).onchange = (e) => ($('#cd1', d).value = e.target.value); $('.foot', d).insertAdjacentHTML('afterbegin', '<button id="dec" class="ghost l" data-tip="给懂技术的人用：把加密草稿解成能看的文件">只解密成 JSON</button>'); $('#dec', d).onclick = guard(async () => { const q = await api('decrypt', { dir: $('#cd1', d).value }); toast(q.encrypted ? '已解密' : '本来就是明文，已复制'); api('show', { file: q.file }); }); }
  else d = dialog(`<h2>导入工具包作品</h2><div class="tip">选有 config.json 的那个文件夹。原文件夹不会被改动。</div>${path('cd1', '作品文件夹', 'dir', pre.dir)}${T}`);
  const pick = (k) => { skin = k; $$('[data-skin]', d).forEach((b) => b.classList.toggle('on', b.dataset.skin === k)); }; $$('[data-skin]', d).forEach((b) => (b.onclick = () => pick(b.dataset.skin)));
  $$('[data-k]', d).forEach((b) => (b.onclick = guard(async () => { const f = (await api('pick', { kind: b.dataset.k })).files[0]; if (f) $('#' + b.dataset.to, d).value = f; })));
  if (from !== 'kit') d.classList.add('wide');
  $$('[data-type]', d).forEach((b) => (b.onclick = () => { tpl = b.dataset.type; $$('[data-type]', d).forEach((x) => x.classList.toggle('on', x === b)); }));
  $('#go', d).onclick = guard(async () => {
    BOOT.settings.template = tpl; api('settings', { template: tpl });
    if (from !== 'kit' && !$('#cs', d)?.checked) { const o = { from, video: $('#cv1', d)?.value, srt: $('#cs1', d)?.value.trim() || undefined, dir: $('#cd1', d)?.value, name: $('#cn', d).value.trim(), template: tpl, skin }; if ((await api('split', o)).long || tpl === '直播回放切片') return wizard(ctx(), o); } // 长草稿、长视频先选怎么分
    const q = await api('create', { from, video: $('#cv1', d)?.value, sub: $('#cs', d)?.checked ? 'none' : $('#cs1', d)?.value.trim() ? 'srt' : 'auto', srt: $('#cs1', d)?.value, dir: $('#cd1', d)?.value, template: BOOT.settings.template, name: $('#cn', d).value, skin }); BOOT.settings.skin = skin;
    const x = await run('新建工程', q.job); await open(x.id);
  });
}
// 拖进来就导入
addEventListener('dragstart', (e) => e.preventDefault()); // 界面里的图片和文字不能被拖起来
let dropN = 0; const isFile = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', (e) => { if (isFile(e) && BOOT.projectsDir) { dropN++; $('#drop').classList.remove('hide'); $('#drop').textContent = '松开就导入：视频、字幕、剪映草稿文件夹都行'; } });
addEventListener('dragleave', (e) => { if (isFile(e) && --dropN <= 0) { dropN = 0; $('#drop').classList.add('hide'); } });
addEventListener('dragover', (e) => { if (isFile(e)) e.preventDefault(); });
addEventListener('drop', guard(async (e) => { if (!isFile(e)) return; e.preventDefault(); dropN = 0; $('#drop').classList.add('hide'); await dropped([...e.dataTransfer.files].map((f) => window.desk?.pathOf(f)).filter(Boolean)); }));
async function dropped(files) {
  const o = {}; for (const f of files) { const { kind } = await api('sniff', { path: f }); if (kind === 'draftfile') o.draft = f.replace(/[\\/][^\\/]+$/, ''); else if (kind) o[kind] ||= f; }
  if (!Object.keys(o).length) throw new Error('认不出这个文件。可以拖视频、SRT 字幕，或剪映草稿文件夹'); if (ID) { await settle(); await home(); }
  if (o.draft) return create('draft', { dir: o.draft }); if (o.kit) return create('kit', { dir: o.kit }); return create('video', o);
}

// ---------------- 后台任务（导出时可以接着剪） ----------------
let trayT = null, seen = new Set(), hidden = new Set();
async function watch() {
  clearTimeout(trayT); const { list } = await api('jobs').catch(() => ({ list: [] })), L = list.filter((j) => !hidden.has(j.n) && !(j.done && j.err === '已取消')).slice(-4);
  $('#tray').innerHTML = L.map((j) => `<div class="jb ${j.done ? (j.err ? 'er' : 'ok') : ''}" data-n="${j.n}"><div class="jh">${I(j.done ? (j.err ? 'warn' : 'check') : 'out')}<b>${esc(j.title)}　${esc(j.name)}</b><button class="ghost ic" data-a="x" aria-label="${j.done ? '关掉' : '取消'}" data-tip="${j.done ? '关掉' : '取消这个任务'}">${I('x', 14)}</button></div><div class="js">${j.done ? esc(j.err || j.result.note || (j.result.file ? `${fmt(j.result.dur, 0)}，${mb(j.result.size)}` : `在剪映里叫“${j.result.name}”`)) : `${esc(j.step)}${j.pct || j.all ? '　' + Math.round(j.all ?? j.pct) + '%' : ''}${remain(j)}`}</div>${j.done ? (j.result?.file ? '<div class="acts"><button class="pri" data-a="play">播放</button><button data-a="show">打开文件夹</button></div>' : '') : `<div class="pg"><i style="width:${j.all ?? j.pct}%"></i></div>`}</div>`).join('');
  $$('#tray [data-a]').forEach((b) => (b.onclick = () => { const j = L.find((x) => x.n === +b.closest('.jb').dataset.n), a = b.dataset.a; if (a === 'x') { if (j.done) hidden.add(j.n); else api('cancel', { n: j.n }); watch(); } else api(a, { file: j.result.file }); }));
  for (const j of list) if (j.done && !seen.has(j.n)) { seen.add(j.n); if (j.result?.dir && ID === j.pid) { P.lastDraft = { name: j.result.name, dir: j.result.dir, time: Date.now() }; snap = JSON.stringify(P); } }
  if (list.some((j) => !j.done)) trayT = setTimeout(watch, 700);
}

// ---------------- 工程状态 ----------------
let ID = null, P, sil, T, E, PV = 0, peaks, follow, sel = null, undo = [], redo = [], snap = '';
async function open(id) {
  const r = await api('open', { id }); if (playing) stop(); hush(); ID = id; P = r.p; sil = r.sil; T = r.T; follow = r.follow; sel = null; undo = []; redo = []; snap = JSON.stringify(P);
  peaks = new Uint8Array(await (await fetch(`/p/${encodeURIComponent(id)}/work/peaks.bin`)).arrayBuffer());
  PV = r.pv; review.end(); bars(true); P.cfg.captions ??= true; snap = JSON.stringify(P); flt = 'all'; await loadWhos();
  $('#home').classList.add('hide'); $('#edit').classList.remove('hide'); $('#nm').textContent = P.name; $('#st').textContent = '已保存'; $('#stage').innerHTML = ''; frames = {}; pps = 0; now = 0;
  $('#srbar')?.remove(); if (P.series) { const b = seriesBar(ctx(), { id, p: P, settle }); $('#left').insertAdjacentHTML('afterbegin', b.html); b.bind($('#srbar')).catch(() => {}); }
  recompute(); buildStage(); renderAll(); seek(T.INTRO + 0.9); if (P.note) { toast(P.note); delete P.note; }
  if (P.wait) jyUi(); else if (P.ask) wordsUi(); else if (hasWords() && burnShown(P) && !P.burn.mode) burnUi(); else if (!BOOT.settings.guided) { BOOT.settings.guided = true; guide(); }
}
function recompute() { setOrder(P.sentences); E = edl(P, sil); }
let saveT, saving = Promise.resolve();
/** 改完 P 之后调用：记撤销、重算、自动保存并刷新预览 */
function commit(full = true) {
  const s = JSON.stringify(P); if (s === snap) return;
  undo.push(snap); if (undo.length > 80) undo.shift(); redo = []; snap = s; after(full);
}
function after(full) { const src = outToSrc(E.segs, now - T.INTRO); recompute(); if (full) renderAll(); else { counts(); draw(); } keepAt = src; $('#st').textContent = '有改动，正在保存…'; clearTimeout(saveT); saveT = setTimeout(flush, 350); }
let keepAt = null;
function flush() {
  clearTimeout(saveT); saveT = null; const id = ID;
  return (saving = saving.then(async () => {
    if (!id || id !== ID) return;
    try { const r = await api('save', { id, p: P }); if (id !== ID) return; const inMain = now >= T.INTRO; T = r.T; if (keepAt !== null && inMain && !playing) now = T.INTRO + srcToOut(E.segs, keepAt); keepAt = null; buildStage(); draw(); show(); $('#st').textContent = '已保存'; } catch (e) { $('#st').textContent = '没保存：' + e.message; toast(e.message, true); }
  }));
}
const settle = async () => { if (saveT) flush(); await saving; };
function step(a, b) {
  if (!a.length) return; const { name, lastDraft, wait, cover, silKey } = P; b.push(snap); P = { ...JSON.parse(a.pop()), name, lastDraft, wait, cover }; snap = JSON.stringify(P); if (sel && !target()) sel = null; after(true); // 工程名、草稿记录和封面不算剪辑，不跟着退（封面里自己有撤销）
  if (P.silKey !== silKey) guard(async () => { await settle(); sil = (await run('重新找停顿', (await api('silence', { id: ID, p: P })).job)).sil; after(true); })();
}

// ---------------- 预览 ----------------
let frames = {}, now = 0, playing = false, V = [], act = 0, segN = -1, bgm = null, lastT = 0, sfxN = 0, stageKey = '';
const Zs = { captions: 4, side: 3, pops: 5, intro: 6, outro: 6, ip: 8 };
function buildStage() {
  const st = $('#stage');
  if (!$('#panel', st)) {
    st.insertAdjacentHTML('afterbegin', `<style id="stcss"></style><div id="bg"></div><div id="panel"><div id="cam"><div class="vb"><video preload="auto" playsinline></video></div><div class="vb" style="visibility:hidden"><video preload="auto" playsinline></video></div></div></div><div id="over"></div><div id="aimx"></div><div id="aim" class="hide"><i d="nw"></i><i d="ne"></i><i d="sw"></i><i d="se"></i><b></b></div>`);
    V = $$('video', st); V.forEach((v) => { v.src = `/p/${encodeURIComponent(ID)}/work/proxy.mp4?${PV}`; v.onseeked = () => { if (!playing && v.isConnected) place(); }; }); act = 0; segN = -1; bindAim();
  }
  const sk = JSON.stringify(T.stage); if (sk !== stageKey || !$('#bg', st).dataset.on) { stageKey = sk; $('#stcss', st).textContent = `#stage{${T.stage.css}}`; $('#bg', st).innerHTML = T.stage.under || ''; $('#bg', st).dataset.on = 1; $('#over', st).innerHTML = T.stage.over || ''; } // 底图、画框和成片用同一份
  for (const k of Object.keys(frames)) if (!T.hash[k]) { frames[k].el.remove(); delete frames[k]; }
  for (const k of T.comps) {
    if (frames[k]?.hash === T.hash[k]) continue;
    const f = document.createElement('iframe'), old = frames[k]?.el, h = T.hash[k]; f.style.zIndex = Zs[k]; frames[k] = { el: old || f, hash: h };
    f.onload = () => { if (frames[k]?.hash !== h) return f.remove(); frames[k].el = f; frames[k].ok = true; if (old && old !== f) old.remove(); show(); };
    f.src = `/p/${encodeURIComponent(ID)}/comp/${k}?h=${h}`; st.append(f);
  }
  layoutStage(); if (bgm) { bgm.pause(); bgm = null; }
}
function layoutStage() { const v = $('#view'), s = Math.min(v.clientWidth / 1920, v.clientHeight / 1080); Object.assign($('#stage').style, { transform: `scale(${s})`, left: (v.clientWidth - 1920 * s) / 2 + 'px', top: (v.clientHeight - 1080 * s) / 2 + 'px' }); }
/** 成片时间 → 正片时间（片头钩子会播正片里的一段声音） */
const media = (t) => { if (t >= T.INTRO && t < T.INTRO + T.MAIN) return t - T.INTRO; if (T.INTRO && T.hookDur && t >= T.HOOK_LEAD && t < T.HOOK_LEAD + T.hookDur) return T.hookSrc + t - T.HOOK_LEAD; return null; };
const segAt = (m) => { let lo = 0, hi = E.segs.length - 1; while (lo < hi) { const c = (lo + hi + 1) >> 1; if (E.segs[c].out <= m + 1e-4) lo = c; else hi = c - 1; } return lo; };
/** 画框和镜头摆成 c 这个状态（见 core.mjs 的 stageOf） */
function boxed(c) { const p = $('#panel'), o = $('#over'); $('#cam').style.transform = `translate(${c.x}px,${c.y}px) scale(${c.s})`; Object.assign(p.style, c.f ? { left: c.X + 'px', top: c.Y + 'px', width: c.W + 'px', height: c.H + 'px', borderRadius: T.panel.r * (1 - c.f) + 'px' } : { left: '', top: '', width: '', height: '', borderRadius: '' }); o.style.opacity = c.f ? Math.max(0, 1 - c.f * 2.5) : ''; }
function place() { // 摆放视频裁剪框和镜头
  const q = T.panel, m = now - T.INTRO, c = camAt(T.cam, Math.max(0, m)); boxed(c);
  const L = cropsOf(P), src = V[act].currentTime, g = L.find((x) => src >= x.s && src < x.e) || L[L.length - 1], b = fitBox(g.crop, P.layout.out, q), k = b.w / g.crop[2];
  V.forEach((v, n) => { const w = v.parentNode; Object.assign(w.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', visibility: n === act ? 'visible' : 'hidden' }); Object.assign(v.style, { width: P.vinfo.w * k + 'px', height: P.vinfo.h * (b.h / g.crop[3]) + 'px', left: -g.crop[0] * k + 'px', top: -g.crop[1] * (b.h / g.crop[3]) + 'px' }); });
}
function show() { // 把所有图层摆到 now 这一刻
  if (!ID || !V.length) return;
  const IN = T.INTRO, OUT = IN + T.MAIN, win = { intro: [0, IN], outro: [OUT, T.TOTAL + 1], ip: [0, T.TOTAL + 1], captions: [IN, OUT], side: [IN, OUT], pops: [IN, OUT] };
  for (const [k, f] of Object.entries(frames)) { const [a, b] = win[k], on = now >= a && now < b; f.el.style.visibility = on ? 'visible' : 'hidden'; if (on) try { f.el.contentWindow.__timelines?.[k]?.totalTime(Math.max(0.001, now - a), false); } catch {} } // 刚载入就停在 0 秒，动画库一步都不画，该藏的会露出来
  place(); $('#tm').textContent = `${fmt(now)} / ${fmt(T.TOTAL)}`; head(); follower();
}
function cue() { // 停着的时候把视频停到对应画面
  const m = media(now); if (m === null || !E.segs.length) return; segN = segAt(m); const s = E.segs[segN], t = s.src + m - s.out;
  if (Math.abs(V[act].currentTime - t) > 0.005) V[act].currentTime = t;
}
function seek(t) { now = Math.min(T.TOTAL - 0.05, Math.max(0, t)); if (keepAt !== null) keepAt = outToSrc(E.segs, now - T.INTRO); // 刚改完还没存好就跳走了：存好以后留在新位置
  segN = -1; cue(); if (bgm) bgm.currentTime = now; sfxN = T.sfx.length; lastT = now; if (playing) { V.forEach((v) => v.pause()); } show(); reveal(); }
let bgmQ = Promise.resolve(); // 配乐一次只拼一份
async function play() {
  if (playing) return stop(); hush();
  await settle(); playing = true; $('#bPlay').innerHTML = I('pause', 18); if (now > T.TOTAL - 0.2) now = 0; segN = -1; lastT = now; clock = performance.now();
  if (review.on) { /* 审核只听人声 */ }
  else if ($('#cBgm').checked && P.cfg.music && !bgm) bgmQ = bgmQ.then(guard(async () => { const id = ID; if (!playing || bgm) return; const want = () => JSON.stringify([P?.cfg.music, T.TOTAL]);
    for (let k; k !== want(); ) { // 拼的时候又换了配乐就重拼
      await settle(); if (id !== ID || !P.cfg.music) return; k = want(); const { job } = await api('bgm', { id }); for (;;) { const j = await api('job', { n: job }); if (j.done) { if (j.err) throw new Error(j.err); break; } await new Promise((r) => setTimeout(r, 200)); } if (id !== ID) return;
    }
    bgm = new Audio(`/p/${encodeURIComponent(ID)}/assets/bgm.m4a?${Date.now()}`); bgm.currentTime = now; if (playing) bgm.play(); }));
  else if (bgm && $('#cBgm').checked) { bgm.currentTime = now; bgm.play(); }
  requestAnimationFrame(tick);
}
const speed = () => P?.cfg.speed || 1;
let till = 0; // 看一遍某处放大：播到这里自己停
function stop() { playing = false; till = 0; $('#bPlay').innerHTML = I('play', 18); V.forEach((v) => v.pause()); bgm?.pause(); }
let clock = 0;
function tick(ts) {
  if (!playing) return;
  const dt = Math.min(0.1, (ts - clock) / 1000) * speed(); clock = ts; if (bgm) bgm.playbackRate = speed();
  const m = media(now);
  if (m === null) { V.forEach((v) => !v.paused && v.pause()); segN = -1; now += Math.max(0, dt); }
  else {
    const v = V[act]; v.playbackRate = speed();
    if (segN < 0) { segN = segAt(m); const s = E.segs[segN], t = s.src + m - s.out; if (Math.abs(v.currentTime - t) > 0.04) v.currentTime = t; v.play().catch(() => {}); preload(); }
    else if (!v.seeking) {
      let s = E.segs[segN];
      if (v.currentTime >= s.end - 0.012) { // 到剪辑点：换到已经预备好的另一个播放器
        if (segN + 1 >= E.segs.length) { now += Math.max(dt, 0.02); v.pause(); if (media(now) !== null) now = T.INTRO + T.MAIN; segN = -1; }
        else { const n = E.segs[++segN]; if (n.src - s.end > 0.02) { const w = V[1 - act]; w.playbackRate = speed(); if (Math.abs(w.currentTime - n.src) > 0.05) w.currentTime = n.src; w.play().catch(() => {}); v.pause(); act = 1 - act; } s = n; preload(); }
      }
      if (segN >= 0) { const mt = s.out + Math.max(0, V[act].currentTime - s.src); now = m === now - T.INTRO ? T.INTRO + mt : T.HOOK_LEAD + mt - T.hookSrc; if (V[act].paused) V[act].play().catch(() => {}); }
    }
  }
  if (now >= T.TOTAL - 0.05) { stop(); now = T.TOTAL - 0.05; }
  if (till && now >= till) stop();
  if (review.on && now >= review.till) { stop(); review.till = 1e9; }
  if ($('#cBgm').checked) { for (const [t, f, vol] of T.sfx) if (t > lastT && t <= now) { const a = new Audio(`/p/${encodeURIComponent(ID)}/assets/sfx/${f}.mp3`); a.volume = vol; a.play().catch(() => {}); } if (bgm && Math.abs(bgm.currentTime - now) > 0.35) bgm.currentTime = now; }
  lastT = now; show(); requestAnimationFrame(tick);
}
function preload() { const n = E.segs[segN + 1]; if (n) V[1 - act].currentTime = n.src; }

// ---------------- 句子列表 ----------------
const byI = (i) => P.sentences.find((x) => x.i === i);
const startOf = (x) => T.INTRO + srcToOut(E.segs, x.s + 0.02);
let flt = 'all';
function renderList() {
  const q = $('#find').value.trim(), f = flt;
  $('#list').innerHTML = P.sentences.filter((x) => (!q || (textOf(x, P.clean) + x.raw).includes(q)) && (f === 'all' || (f === 'del' ? x.del : f === 'mark' ? x.mark && !x.del : !x.del))).map((x) => `<div class="s${x.del ? ' del' : ''}${x.mark && !x.del ? ' mark' : ''}${x.hide ? ' hid' : ''}${sel?.k === 's' && sel.i === x.i ? ' sel' : ''}" data-i="${x.i}"><span class="t">${fmt(x.s)}</span><div class="x" contenteditable="plaintext-only" spellcheck="false">${esc(x.del || x.noText ? x.text ?? x.raw : textOf(x, P.clean))}</div><button class="k" data-tip="${x.del ? '恢复这句' : '删掉这句'}" aria-label="${x.del ? '恢复这句' : '删掉这句'}">${I(x.del ? 'replay' : 'x', 14)}</button>${(x.del || x.mark) && x.why ? `<span class="why">${esc(x.why)}</span>` : x.hide && !x.noText ? '<span class="why">字幕已隐藏，声音保留</span>' : ''}</div>`).join('') || `<div class="tip" style="padding:24px 16px;text-align:center">${q ? '没有搜到这句话' : f === 'mark' ? '标黄的都看完了' : '这里是空的'}</div>`;
  curI = null; counts(); head();
}
function counts() {
  const S = P.sentences, k = S.filter((x) => !x.del).length, m = S.filter((x) => x.mark && !x.del).length;
  $('#flt').innerHTML = [['all', '全部', S.length], ['mark', '待看', m, m ? 'y' : ''], ['keep', '保留', k], ['del', '删掉', S.length - k]].map(([v, n, c, y]) => `<button data-f="${v}" class="${flt === v ? 'on ' : ''}${y || ''}">${n}<i>${c}</i></button>`).join('');
  $('#markbar').classList.toggle('hide', !m || review.on); $('#wordbar').classList.toggle('hide', hasWords() || review.on); $('#wordbar span').textContent = P.wait ? '在等剪映的字幕' : '还没有文字'; $('#outbar').classList.toggle('hide', !hasWords() || !!m || review.on);
  const at = !hasWords() ? 0 : m ? 1 : 2; $('#steps').innerHTML = [['文字', ''], ['看标黄', m || ''], ['导出', '']].map(([n, c], i) => `<button data-st="${i}" class="${i === at ? 'on' : i < at ? 'ok' : ''}"><u>${i < at ? I('check', 12) : i + 1}</u>${n}${c ? `<i>${c}</i>` : ''}</button>`).join(''); $('#cnt').innerHTML = `<span>成片 ${fmt((T.TOTAL - T.MAIN + E.duration) / speed(), 0)}</span><span>原片 ${fmt(P.dur, 0)}，剪掉 ${Math.max(0, Math.round((1 - E.duration / P.dur) * 100))}%</span>`; $('#bUndo').disabled = !undo.length; $('#bRedo').disabled = !redo.length;
}
let curI = null;
function head() { // 高亮正在说的那句
  const m = now - T.INTRO; let i = null; if (m >= 0) for (const c of E.caps) { if (c.start <= m + 0.02) i = c.i; else break; }
  if (i === curI) return; $('.s.cur')?.classList.remove('cur'); curI = i; const el = $(`.s[data-i="${i}"]`); if (el) { el.classList.add('cur'); if (playing && !review.on) el.scrollIntoView({ block: 'center' }); }
}
$('#list').addEventListener('click', (e) => {
  const row = e.target.closest('.s'); if (!row) return; const x = byI(+row.dataset.i);
  if (e.target.closest('.k')) { if (x.del) { delete x.del; delete x.mark; delete x.why; } else { x.del = true; delete x.why; } return commit(); }
  if (e.target.closest('.t')) { select({ k: 's', i: x.i }); return seek(startOf(x)); }
});
$('#list').addEventListener('focusin', (e) => { const row = e.target.closest('.s'); if (row && e.target.classList.contains('x')) { select({ k: 's', i: +row.dataset.i }, true); if (!playing) seek(startOf(byI(+row.dataset.i))); } });
$('#list').addEventListener('focusout', (e) => { if (!e.target.classList.contains('x')) return; const x = byI(+e.target.closest('.s').dataset.i), t = e.target.textContent.trim(); if (x && !x.noText && t !== (x.del ? x.text ?? x.raw : textOf(x, P.clean))) { const was = x.text ?? textOf(x, P.clean); x.text = t; commit(false); offerFix(was, t); } });
$('#list').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const r = $$('.s', $('#list')), n = r.indexOf(e.target.closest('.s')); e.target.blur(); $('.x', r[n + 1] || r[n]).focus(); } if (e.key === 'Escape') e.target.blur(); });
$('#steps').onclick = (e) => { const b = e.target.closest('button'); if (b) [() => (hasWords() ? toast('文字已经有了。想重新拿，点右上角“重新自动剪”', 'tip') : $('#bWords').click()), () => (hasWords() ? review.go() : $('#bWords').click()), () => $('#bOut').click()][+b.dataset.st](); };
$('#bOut2').onclick = () => $('#bOut').click(); $('#bLook').onclick = () => { tab = 'look'; insp(); };
$('#find').oninput = renderList; $('#flt').onclick = (e) => { const b = e.target.closest('button'); if (b) { flt = b.dataset.f; renderList(); } };
$('#bMarkDel').onclick = () => { let n = 0; P.sentences.forEach((x) => { if (x.mark && !x.del) { x.del = true; n++; } }); commit(); toast(n ? `删掉了 ${n} 句，可以撤销` : '没有标黄的句子'); };
$('#bMarkOk').onclick = () => { P.sentences.forEach((x) => { if (!x.del) { delete x.mark; delete x.why; } }); commit(); };

// ---------------- 右侧面板 ----------------
let tab = 'sel';
const KIND = { chapters: '章节', cards: '字卡', pops: '金句', bubbles: '气泡', acts: '动作', zooms: '放大', wides: '铺满' };
const kinds = () => Object.entries(KIND).filter(([k]) => k !== 'wides' || P.cfg.style.layout === 'auto'), isSpan = (k) => k === 'zooms' || k === 'wides'; // 铺满：只有自动切换布局才用
const KI = { chapters: 'chapter', cards: 'card', pops: 'pop', bubbles: 'bubble', acts: 'act', zooms: 'zin', wides: 'fit' }, adds = () => `<div class="adds">${kinds().map(([k, n]) => `<button data-add="${k}" data-h="${k}" style="--c:var(--k-${k})">${I(KI[k], 17)}${n}</button>`).join('')}</div>`;
const ACT = { point: '指画面', surprise: '惊讶', think: '思考', happy: '开心', nod: '点头' };
const target = () => (!sel ? null : sel.k === 's' ? byI(sel.i) : sel.k === 'seg' ? E.segs[sel.n] : sel.k === 'range' ? sel : P.plan[sel.k]?.[sel.n]);
function select(s, quiet) { sel = s; if (!quiet) tab = 'sel'; if (s?.k === 's' && !quiet) { $('.s.sel')?.classList.remove('sel'); $(`.s[data-i="${s.i}"]`)?.classList.add('sel'); $(`.s[data-i="${s.i}"]`)?.scrollIntoView({ block: 'nearest' }); } if (tab === 'sel') insp(); draw(); follower(); }
$$('.tabs button').forEach((b) => (b.onclick = () => { tab = b.dataset.t; insp(); }));
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const set = (o, p, v) => { const ks = p.split('.'), l = ks.pop(); let a = o; for (const k of ks) a = a[k] ??= {}; if (v === undefined) delete a[l]; else a[l] = v; };
let typed = false; // 正在处理打字框的改动：这时不重画右侧面板，不然正要点的下一个框或按钮会没掉
/** data-b="路径" 的输入框自动和对象双向绑定 */
function bind(root, obj, done) { $$('[data-b]', root).forEach((el) => { const p = el.dataset.b, t = el.dataset.t || el.type, txt = ['text', 'list', 'number', 'area', 'textarea'].includes(t); let v = get(obj, p); if (t === 'checkbox') el.checked = v !== false && v !== undefined && v !== null; else if (t === 'list') el.value = (v || []).join('，'); else el.value = v ?? ''; el.onchange = () => { let n = t === 'checkbox' ? el.checked : t === 'list' ? el.value.split(/[，,、\n]/).map((s) => s.trim()).filter(Boolean) : t === 'number' || t === 'range' ? (el.value === '' ? undefined : +el.value) : el.value; if (typeof n === 'number' && Number.isNaN(n)) return; set(obj, p, n); typed = txt; try { done(p); } finally { typed = false; } }; }); }
const F = (label, b, type = 'text', x = '') => `<div class="f"><label>${label}</label>${type === 'area' ? `<textarea rows="2" data-b="${b}" ${x}></textarea>` : `<input type="${type === 'list' ? 'text' : type}" data-t="${type}" data-b="${b}" ${x}>`}</div>`;
const itemStart = (k, o) => { if (isSpan(k)) return zoomRange(E.caps, o)?.[0] ?? null; const c = capAt(E.caps, o.at); return c ? c.start + (o.dt || 0) : null; };
const label = (k, o) => (k === 'pops' ? o.a : k === 'bubbles' ? o.text : k === 'acts' ? ACT[o.act] : k === 'zooms' ? `${o.full ? '全屏 ' : ''}${o.s} 倍` : k === 'wides' ? '录屏铺满' : o.title);
/** 换过的东西记一笔，换样式时保留 */
const touch = (k, c) => { const t = (P.cfg.touched = structuredClone(touchedOf(P.cfg))); if (c) t.theme.includes(c) || t.theme.push(c); else t[k] = true; };
/** 试听配乐、音效：再点一下停 */
let au = null; const hush = () => { au?.pause(); au = null; $$('.hear.on').forEach((b) => { b.classList.remove('on'); b.innerHTML = I('play', 12) + b.dataset.n; }); };
const hearBtn = (url, n, vol = 1) => `<button class="hear${au?.k === url ? ' on' : ''}" data-hear="${url}" data-vol="${vol}" data-n="${n}" aria-label="试听" ${url ? '' : 'disabled'}>${I(au?.k === url ? 'pause' : 'play', 12)}${n}</button>`;
function hears(d) { $$('[data-hear]', d).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const k = b.dataset.hear, same = au?.k === k; hush(); if (same) return; stop(); au = new Audio(k); au.k = k; au.volume = +b.dataset.vol; au.onended = hush; au.play().catch(() => { hush(); toast('这段声音放不出来', true); }); b.classList.add('on'); b.innerHTML = I('pause', 12) + b.dataset.n; })); }
const sfxUrl = (u) => { const c = P.cfg.sfx || {}, o = c.over?.[u]; if (o === 'none') return ['', 1]; if (o === 'my') return [`/p/${encodeURIComponent(ID)}/assets/sfx/${c.my[u].f}.mp3`, 0.6]; const f = BOOT.sfxLib[o] ? o : BOOT.sfxSets[c.set || 'clear'][u][0]; return ['/sfx/' + f, BOOT.sfxLib[f][2]]; };
function soundSec() {
  const m = P.cfg.music, pk = !m ? 'no' : typeof m === 'string' ? m : 'my', c = P.cfg.sfx || {}, off = P.cfg.style.sfx === false;
  const row = (k, n, x) => `<div class="mr${pk === k ? ' on' : ''}" data-mu="${k}" role="button" tabindex="0"><b>${n}</b>${x}</div>`;
  return `<div class="h">配乐${q('music')}</div>${Object.entries(BOOT.music).map(([k, x]) => row(k, x.name, Array.from({ length: x.n }, (_, i) => hearBtn(`/music/${encodeURIComponent(k)}/${i}`, i + 1)).join(''))).join('')}${row('my', '我自己的音乐', pk === 'my' ? `<small>${esc([m].flat().map((f) => f.split(/[\\/]/).pop()).join('、'))}</small>` : '')}${row('no', '不要配乐', '')}
    <div class="h">音效${q('sfx')}</div><div class="pk"><select id="ss" aria-label="音效套装">${Object.entries(BOOT.sfxSets).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('')}<option value="off">不要音效</option></select></div>${off ? '' : `<details class="sx" ${sxOpen ? 'open' : ''}><summary>${I('right', 14)}逐个试听、单独换</summary>${Object.entries(BOOT.sfxUses).map(([u, n]) => { const [url, v] = sfxUrl(u), o = c.over?.[u] || ''; return `<div class="sr"><span>${n}</span><select data-su="${u}" aria-label="${n}音效"><option value="">跟着整套</option><option value="none">不要</option><option value="my">${c.my?.[u] ? '我的：' + esc(c.my[u].name) : '用我自己的…'}</option>${o === 'my' ? '<option value="new">换一个我自己的…</option>' : ''}${Object.entries(BOOT.sfxLib).map(([f, [t]]) => `<option value="${f}">${t}</option>`).join('')}</select>${hearBtn(url, '', v)}</div>`; }).join('')}</details>`}`;
}
let sxOpen = false;
function soundBind(d) {
  const c = P.cfg; hears(d);
  $$('[data-mu]', d).forEach((r) => { r.onclick = guard(async () => { const k = r.dataset.mu; if (k === 'my') { const f = (await api('pick', { kind: 'music' })).files; if (!f.length) return; c.music = f; } else c.music = k === 'no' ? null : k; touch('music'); commit(); }); r.onkeydown = (e) => { if (e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); } }; });
  const ss = $('#ss', d); ss.value = c.style.sfx === false ? 'off' : c.sfx?.set || 'clear'; ss.onchange = () => { hush(); c.style.sfx = ss.value !== 'off'; if (c.style.sfx) c.sfx = { ...c.sfx, set: ss.value }; touch('sfx'); commit(); };
  if ($('.sx', d)) $('.sx', d).ontoggle = (e) => { sxOpen = e.target.open; };
  $$('[data-su]', d).forEach((s) => { const u = s.dataset.su; s.value = c.sfx?.over?.[u] || ''; s.onchange = guard(async () => {
    let v = s.value; hush();
    if (v === 'new' || (v === 'my' && !c.sfx?.my?.[u])) { const f = (await api('pick', { kind: 'music' })).files[0]; if (!f) return insp(); const r = await api('sfxmine', { id: ID, use: u, file: f }); c.sfx = { ...c.sfx, my: { ...c.sfx?.my, [u]: r } }; v = 'my'; }
    c.sfx = { set: 'clear', ...c.sfx, over: { ...c.sfx?.over, [u]: v } }; if (!v) delete c.sfx.over[u]; touch('sfx'); commit();
  }); });
}
/** 用现在这一帧，把每种样式并排画出来 */
const compareUi = guard(async () => {
  stop(); hush(); const O = P.layout.out, v = V[act], L = cropsOf(P), g = L.find((x) => v.currentTime >= x.s && v.currentTime < x.e) || L[L.length - 1], b = fitBox(g.crop, O, O), k = v.videoWidth / P.vinfo.w, c = Object.assign(document.createElement('canvas'), { width: O.w, height: O.h }), x = c.getContext('2d');
  x.fillStyle = T.theme.paper; x.fillRect(0, 0, O.w, O.h); x.drawImage(v, g.crop[0] * k, g.crop[1] * k, g.crop[2] * k, g.crop[3] * k, b.x, b.y, b.w, b.h);
  const d = dialog(`<h2>样式对比</h2><p class="tip">正在用现在这一帧画 ${BOOT.skins.length} 种样式，要十来秒。</p><div class="cmp load">` + '<div></div>'.repeat(BOOT.skins.length) + '</div><div class="foot"><button data-x>关闭</button></div>', true), id = ID; await settle();
  let r; try { r = await api('compare', { id, p: P, t: now >= T.INTRO && now < T.INTRO + 4 ? T.INTRO + Math.min(4.5, T.MAIN * 0.6) : now, frame: c.toDataURL('image/jpeg', 0.9), w: O.w, h: O.h }); } catch (e) { if (d.isConnected) close(); throw e; } if (!d.isConnected || ID !== id) return;
  $('.tip', d).textContent = '点一张就换成那种样式。配色、配乐、音效、小人一起换，你改过的会留着。'; const box = $('.cmp', d); box.classList.remove('load');
  box.innerHTML = BOOT.skins.map((s) => `<button class="skin${s.id === (P.cfg.skin || 'blue') ? ' on' : ''}" data-skin="${s.id}"><img src="/p/${encodeURIComponent(id)}/work/${encodeURIComponent('对比')}/${s.id}.jpg?${r.v}" alt=""><b>${esc(s.name)}</b><small>${esc(s.tag)}</small></button>`).join('');
  $$('[data-skin]', box).forEach((e) => (e.onclick = () => { close(); useSkin(e.dataset.skin); }));
});
function useSkin(k) { if (k === (P.cfg.skin || 'blue')) return; const K = BOOT.skins.find((s) => s.id === k); hush(); if (bgm) { bgm.pause(); bgm = null; } setSkin(P.cfg, K); commit(); toast(`换成了“${K.name}”，可以撤销`); }
function insp() {
  $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab)); const d = $('#insp'), o = target();
  if (tab === 'sel') {
    if (!o) d.innerHTML = '<div class="empty" style="padding:34px 16px">' + I('hand', 28) + '点左边一句话，或者下面时间线上的东西，就能在这里改。</div><div class="tip" style="margin-top:14px">在时间线的声音条上拖一段，按 Delete 就能剪掉。</div>';
    else if (sel.k === 's') {
      d.innerHTML = `<div class="h">第 ${P.sentences.indexOf(o) + 1} 句</div>${o.noText ? '' : F('字幕', 'text', 'area')}<div class="tip">识别原文：${esc(o.raw)}</div><div class="r2">${F('原片开始（秒）', 's', 'number', 'step=".05"')}${F('原片结束（秒）', 'e', 'number', 'step=".05"')}</div>
      <div class="acts"><button id="a1" class="${o.del ? '' : 'dan'}">${I(o.del ? 'replay' : 'trash', 14)}${o.del ? '恢复' : '删掉'}</button>${o.noText ? '' : `<button id="a2" data-h="hidecap">${I(o.hide ? 'eye' : 'eyeoff', 14)}${o.hide ? '显示字幕' : '只隐藏字幕'}</button><button id="a3" data-h="split">${I('split', 14)}从中间拆开</button>`}${o.cs !== undefined || o.ce !== undefined ? '<button id="a4">字幕时间复原</button>' : ''}</div>${o.del ? '' : `<div class="h">在这句加</div>${adds()}<div class="h">片头钩子${q('hook')}</div><div class="acts" style="margin-top:0"><button data-hk="from">设为第一句</button><button data-hk="to">设为最后一句</button></div>`}`;
      const cp = { ...o, text: o.text ?? textOf(o, P.clean) }; bind(d, cp, (k) => { if (k !== 'text' && !(cp.e > cp.s)) return toast('结束要晚于开始', true); o[k] = cp[k]; commit(); });
      { const ta = $('[data-b="text"]', d); if (ta) { let was; ta.onfocus = () => (was = ta.value.trim()); ta.onblur = () => offerFix(was, ta.value.trim()); } }
      $('#a1', d).onclick = () => { if (o.del) { delete o.del; delete o.mark; delete o.why; } else o.del = true; commit(); }; if ($('#a2', d)) $('#a2', d).onclick = () => { o.hide = !o.hide; if (!o.hide) delete o.hide; commit(); }; if ($('#a3', d)) $('#a3', d).onclick = () => split(o); if ($('#a4', d)) $('#a4', d).onclick = () => { delete o.cs; delete o.ce; commit(); };
      $$('[data-add]', d).forEach((b) => (b.onclick = () => addItem(b.dataset.add, o.i))); $$('[data-hk]', d).forEach((b) => (b.onclick = () => { const H = P.cfg.hook, k = b.dataset.hk; H[k] = o.i; H.from ??= o.i; H.to ??= o.i; if (byI(H.from) && byI(H.to) && byI(H.from).s > byI(H.to).s) H[k === 'from' ? 'to' : 'from'] = o.i; commit(); toast('片头钩子已更新'); }));
    } else if (sel.k === 'range') { d.innerHTML = `<div class="h">选中的一段</div><div class="tip">正片 ${fmt(o.a, 2)} 到 ${fmt(o.b, 2)}，共 ${(o.b - o.a).toFixed(2)} 秒</div><div class="acts"><button class="pri" id="a1">删掉这段</button></div>`; $('#a1', d).onclick = del; }
    else if (sel.k === 'seg') { d.innerHTML = `<div class="h">正片片段 ${sel.n + 1}/${E.segs.length}</div><div class="tip">原片 ${fmt(o.src, 2)} 到 ${fmt(o.end, 2)}，共 ${(o.end - o.src).toFixed(2)} 秒</div><div class="acts"><button id="a1">删掉这段</button><button id="a2">开头多留 0.1 秒</button><button id="a3">结尾多留 0.1 秒</button></div>${P.ops?.length ? `<div class="h">手工微调 ${P.ops.length} 处</div><button id="a4">全部还原成自动剪辑</button>` : ''}`; $('#a1', d).onclick = del; $('#a2', d).onclick = () => { op(o.src - 0.1, o.src, true); }; $('#a3', d).onclick = () => { op(o.end, o.end + 0.1, true); }; if ($('#a4', d)) $('#a4', d).onclick = () => { P.ops = []; commit(); }; }
    else {
      const k = sel.k, c = capAt(E.caps, isSpan(k) ? o.from : o.at);
      d.innerHTML = `<div class="h">${KIND[k]}${q(k)}</div><div class="tip">${c ? `在“${esc(c.text)}”这句` : '对应的句子没了'}</div>` + ({
        chapters: () => F('章节名（8 字以内最好看）', 'title') + F('说明', 'sub'),
        cards: () => F('标题', 'title') + F('说明', 'sub') + F('显示几秒（空着就留到下一张）', 'dur', 'number', 'step=".5" min="1"') + `<div class="f"><label>图标</label><div class="icg">${Object.keys(ICONS).map((n) => `<button data-ic="${n}" class="${o.icon === n ? 'on' : ''}" title="${n}">${icon(n, 20, 2)}</button>`).join('')}</div></div>`,
        pops: () => F('大字', 'a') + F('小字', 'b'), bubbles: () => F('气泡里的话（8 字以内）', 'text'),
        acts: () => `<div class="f"><label>动作</label><select data-b="act">${Object.entries(ACT).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>`,
        zooms: () => zoomSec(o), wides: () => '<div class="tip">这段时间录屏铺满整个画面，字卡说到时浮出来几秒。拖时间线上的两头改长短。</div>',
      }[k])() + `<div class="acts"><button id="a1">移到播放位置</button><button class="dan" id="a2">${I('trash', 14)}删除</button></div>`;
      if (k === 'zooms') zoomBind(d, o); else bind(d, o, () => commit()); $$('[data-ic]', d).forEach((b) => (b.onclick = () => { o.icon = b.dataset.ic; commit(); }));
      $('#a1', d).onclick = () => moveItem(k, o, now - T.INTRO); $('#a2', d).onclick = del;
    }
  } else if (tab === 'pack') {
    d.innerHTML = `<div class="tip">先在左边选一句，再点“加”。点名字可以改。</div>` + kinds().map(([k, n]) => `<div class="h" style="--c:var(--k-${k})"><span class="dot"></span>${n}　${P.plan[k].length}${q(k)}<button data-add="${k}">${I('plus', 13)}加</button></div>${k === 'zooms' ? `<div class="acts" style="margin:0 0 8px"><button id="rz">重新自动找</button><select id="rf" aria-label="全屏放大几处" style="width:auto"><option value="0">不要全屏的</option><option value="1">每分钟最多 1 处全屏</option><option value="2">每分钟最多 2 处全屏</option></select></div>` : ''}` + P.plan[k].map((o, i) => [itemStart(k, o), o, i]).sort((a, b) => a[0] - b[0]).map(([t, o, i]) => `<button class="it" data-g="${k}" data-n="${i}"><span>${t === null ? '--' : fmt(t + T.INTRO, 0)}</span><b>${esc(label(k, o))}</b></button>`).join('')).join('');
    $('#rf', d).value = fullN; $('#rf', d).onchange = (e) => { fullN = +e.target.value; }; $('#rz', d).onclick = refollow;
    $$('[data-g]', d).forEach((b) => (b.onclick = () => { const k = b.dataset.g, o2 = P.plan[k][+b.dataset.n]; seek(T.INTRO + (itemStart(k, o2) ?? 0) + 0.9); select({ k, n: +b.dataset.n }); }));
    $$('[data-add]', d).forEach((b) => (b.onclick = () => { const i = sel?.k === 's' ? sel.i : capAtNow()?.i; if (i === undefined) return toast('先选一句话', true); addItem(b.dataset.add, i); }));
  } else if (tab === 'head') {
    const H = P.cfg.hook, hs = H.from && H.to ? E.caps.filter((c) => c.start >= (capAt(E.caps, H.from)?.start ?? 0) && c.start <= (capAt(E.caps, H.to)?.start ?? -1)) : [];
    d.innerHTML = `<label class="ck"><input type="checkbox" data-b="style.intro">要片头</label>${F('大标题（12 字以内）', 'title')}${F('标题上面的小字', 'kicker')}${F('标签（用逗号隔开）', 'tags', 'list')}${F('左上角小标', 'tag')}${F('机构或课程名', 'org')}<div class="h">片头钩子${q('hook')}</div><div class="tip">${hs.length ? esc(hs.map((c) => c.text).join('，')) + `（${(hs[hs.length - 1].end - hs[0].start).toFixed(1)} 秒）` : '没有设。在左边选一句，在右边“选中”里点“设为第一句”。'}</div>${F('钩子上面的引导语', 'hook.lead')}${hs.length ? '<div class="acts"><button id="a1">不要钩子</button></div>' : ''}
    <div class="h"><label class="ck" style="margin:0"><input type="checkbox" data-b="style.outro">要片尾</label>${q('outro')}</div>${F('片尾标题', 'outro.title')}${(P.cfg.outro.points || []).slice(0, 4).map((_, n) => `<div class="dr"><select data-b="outro.points.${n}.0">${Object.keys(ICONS).map((i) => `<option>${i}</option>`).join('')}</select><input data-b="outro.points.${n}.1"><input data-b="outro.points.${n}.2"><button class="ghost" data-pd="${n}" aria-label="删掉这条">${I('x', 13)}</button></div>`).join('')}${(P.cfg.outro.points || []).length < 4 ? '<div class="acts"><button id="a2">加一条要点</button></div>' : ''}${F('课后任务', 'outro.task')}${F('结束语', 'outro.end')}`;
    bind(d, P.cfg, () => commit()); if ($('#a1', d)) $('#a1', d).onclick = () => { H.from = H.to = null; commit(); }; if ($('#a2', d)) $('#a2', d).onclick = () => { (P.cfg.outro.points ||= []).push(['check', '要点', '说明']); commit(); }; $$('[data-pd]', d).forEach((b) => (b.onclick = () => { P.cfg.outro.points.splice(+b.dataset.pd, 1); commit(); }));
  } else {
    d.innerHTML = `<div class="h">成片样式${q('skin')}<button id="cmp">${I('eye', 13)}对比</button></div>${skinPick(P.cfg.skin || 'blue')}` + burnSec() + `<div class="h">版式${q('style')}</div><div class="lays">${Object.entries(LAYS).map(([k, [n, t]]) => `<button data-lay="${k}" class="${(P.cfg.style.layout || 'right') === k ? 'on' : ''}" data-tip="${t}">${layPic(k)}<b>${n}</b></button>`).join('')}</div>${['full', 'auto'].includes(P.cfg.style.layout) ? '<label class="ck"><input type="checkbox" id="lflip">字卡放左边</label>' : ''}<label class="ck"><input type="checkbox" data-b="captions">显示软件的字幕</label><label class="ck"><input type="checkbox" data-b="style.side">章节和字卡</label><div class="r2">${F('字幕大小', 'style.captionSize', 'number', 'min="24" max="80"')}${F('字幕上下移', 'style.captionDy', 'number', 'min="-300" max="60"')}</div>${F('字幕里要标色的词' + q('highlight'), 'highlight', 'list')}
    ${whoPick(P.cfg, WHOS, { I, esc, q })}
    <div class="h">颜色${q('colors')}</div><div class="r3">${[['main', '主色'], ['main2', '亮一点'], ['deep', '深一点'], ['ink', '文字'], ['paper', '背景']].map(([k, n]) => F(n, 'theme.' + k, 'color')).join('')}</div>${touchedOf(P.cfg).theme.length ? '<button id="cr">恢复样式自带的颜色</button>' : ''}
    <div class="h">成片速度${q('speed')}</div><select id="spd" aria-label="成片速度">${[1, 1.1, 1.2, 1.25, 1.3, 1.5].map((v) => `<option value="${v}">${v === 1 ? '原速' : v + ' 倍'}</option>`).join('')}</select>
    ${soundSec()}
    <div class="h">原片裁剪${q('crop')}</div><div class="tip">软件自动识别了 ${P.layout.segments.length} 段画面。裁掉任务栏、软件边框时改这里。</div>${P.layout.segments.map((s, n) => `<button class="it" data-c="${n}"><span>${fmt(s.s, 0)}–${fmt(s.e, 0)}</span><b>${{ editor: 'PPT 界面', full: '全屏', screen: '录屏' }[s.mode] || s.mode}　${s.crop[2]}×${s.crop[3]}</b></button>`).join('')}<div class="acts"><button id="fz">裁剪后重新找放大位置</button></div>
    <div class="h">停顿怎么剪${q('silence')}</div><div class="r2"><div class="f"><label>多安静算停顿（dB）</label><input type="number" id="q1" value="${P.cut.silence_db}"></div><div class="f"><label>停多久才剪（秒）</label><input type="number" step=".05" id="q2" value="${P.cut.silence_min}"></div><div class="f"><label>剪完留多少（秒）</label><input type="number" step=".02" id="q3" value="${P.cut.silence_keep}"></div><div class="f"><label>句尾多留（秒）</label><input type="number" step=".02" id="q4" value="${P.cut.post}"></div></div>`;
    if (!P.cfg.theme) P.cfg.theme = { ...T.theme, auto: true }; if (!P.cfg.autoTheme && (P.cfg.skin || 'blue') === 'blue') P.cfg.autoTheme = { ...P.cfg.theme, auto: true }; snap = JSON.stringify(P); // 手改颜色之前留一份底
    bind(d, P.cfg, (p) => { if (p.startsWith('theme.')) { touch('theme', p.slice(6)); delete P.cfg.theme.auto; } commit(); });
    $$('[data-who]', d).forEach((b) => (b.onclick = guard(() => useWho(b.dataset.who))));
    $$('[data-skin]', d).forEach((b) => (b.onclick = () => useSkin(b.dataset.skin))); $('#cmp', d).onclick = compareUi; soundBind(d);
    $$('[data-lay]', d).forEach((b) => (b.onclick = () => { const k = b.dataset.lay; if (k === 'right') delete P.cfg.style.layout; else P.cfg.style.layout = k; if (k === 'auto' && !P.plan.wides.length) P.plan.wides = autoWides(followToOut(follow, E.segs), E.caps, E.duration); if (sel?.k === 'wides') sel = null; commit(); if (k === 'auto' && !P.plan.wides.length) toast('没找到在演示操作的地方，先按字卡在旁边放。可以在“编排”里自己加铺满', 'tip'); }));
    if ($('#lflip', d)) { $('#lflip', d).checked = !!P.cfg.style.flip; $('#lflip', d).onchange = (e) => { P.cfg.style.flip = e.target.checked; commit(); }; }
    $('#spd', d).value = speed(); $('#spd', d).onchange = (e) => { if (+e.target.value === 1) delete P.cfg.speed; else P.cfg.speed = +e.target.value; commit(); };
    if ($('#cr', d)) $('#cr', d).onclick = () => { P.cfg.touched = { ...structuredClone(touchedOf(P.cfg)), theme: [] }; setSkin(P.cfg, BOOT.skins.find((s) => s.id === (P.cfg.skin || 'blue'))); commit(); };
    $$('[data-c]', d).forEach((b) => (b.onclick = () => cropUi(+b.dataset.c))); if ($('#bu1', d)) $('#bu1', d).onclick = burnUi; if ($('#bu2', d)) $('#bu2', d).onclick = burnBox;
    $('#fz', d).onclick = refollow;
    for (const [q, k] of [['#q3', 'silence_keep'], ['#q4', 'post']]) $(q, d).onchange = (e) => { P.cut[k] = Math.max(0, +e.target.value || 0); commit(); };
    for (const [q, k] of [['#q1', 'silence_db'], ['#q2', 'silence_min']]) $(q, d).onchange = guard(async (e) => { P.cut[k] = +e.target.value; await settle(); const r = await run('重新找停顿', (await api('silence', { id: ID, p: P })).job); sil = r.sil; P.lufs = r.lufs; P.silKey = r.silKey; commit(); });
  }
}
// 角落小人：换一个，或者加自己的图片
let WHOS = [], WDEF = '';
const loadWhos = async () => { const r = await api('whos', { id: ID, who: P.cfg.who }); WHOS = r.list; WDEF = r.def; };
async function useWho(k) {
  if (k === '+' || k === 'edit') { const w = k === 'edit' ? WHOS.find((x) => x.id === P.cfg.who) : null; stop(); await settle(); return editWho(ctx(), w, WDEF, async (r) => { if (r && !w) { touch('ip'); P.cfg.ip = 'catboy'; P.cfg.who = r.id; } await loadWhos(); if (JSON.stringify(P) === snap) after(true); else commit(); }); } // 改的是正在用的：工程没变，画面要重画
  touch('ip'); P.cfg.ip = k === 'none' ? 'none' : 'catboy'; if (k === 'cat') delete P.cfg.who; else if (k !== 'none') P.cfg.who = k; commit();
}
// 放大镜头的面板
const LAYS = { right: ['字卡在右', '录屏在左，章节和字卡在右边一直显示'], left: ['字卡在左', '章节和字卡在左边，录屏在右'], full: ['整屏录屏', '录屏铺满整个画面，字卡说到时浮出来几秒'], auto: ['自动切换', '讲概念时字卡在旁边，演示操作时录屏铺满'] };
const layPic = (k) => { const r = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" class="${c}"/>`, a = r(3, 4, 40, 25, 'v') + r(46, 4, 11, 8, 'c') + r(46, 14, 11, 11, 'c'); return `<svg viewBox="0 0 60 34">${k === 'right' ? a : k === 'left' ? r(17, 4, 40, 25, 'v') + r(3, 4, 11, 8, 'c') + r(3, 14, 11, 11, 'c') : k === 'full' ? r(0, 0, 60, 34, 'v') + r(44, 5, 12, 10, 'c') : `<g transform="scale(.5) translate(0 17)">${a}</g><g transform="translate(31 8.5) scale(.48)">${r(0, 0, 60, 34, 'v') + r(44, 5, 12, 10, 'c')}</g>`}</svg>`; };
let fullN = 1;
/** 重新分析画面，再自动放放大镜头 */
const refollow = guard(async () => { await settle(); follow = (await run('重新找放大位置', (await api('follow', { id: ID, p: P })).job)).follow; const F = followToOut(follow, E.segs); P.plan.zooms = autoZooms(F, E.caps, E.duration, { full: fullN, out: P.layout.out }, P.plan); if (P.cfg.style.layout === 'auto') P.plan.wides = autoWides(F, E.caps, E.duration); if (isSpan(sel?.k)) sel = null; commit(); toast(`放了 ${P.plan.zooms.length} 个放大镜头，其中全屏 ${P.plan.zooms.filter((z) => z.full).length} 个`); });
const PACE = [['慢推', 1.4], ['正常', 0.7], ['快速', 0.35], ['直接切', 0]];
/** 正在改哪个点：0 是起点，后面是 path 里的 */
const spot = (o) => (sel.q && o.path?.[sel.q - 1]) || o;
function zoomSec(o) {
  const [a, b] = zoomRange(E.caps, o) || [0, 0], pace = (k, n) => `<div class="f"><label>${n}</label><div class="pace">${PACE.map(([t, v]) => `<button data-pc="${k}" data-v="${v}" class="${(o[k] ?? 0.7) === v ? 'on' : ''}">${t}</button>`).join('')}<input type="number" step=".1" min="0" max="5" data-ps="${k}" value="${o[k] ?? 0.7}" aria-label="${n}几秒"><span>秒</span></div></div>`;
  const L = [o, ...(o.path || [])];
  return `<div class="seg2"><button data-fm="0" class="${o.full ? '' : 'on'}">${I('zin', 15)}在画框里放大</button><button data-fm="1" class="${o.full ? 'on' : ''}">${I('fit', 15)}铺满整个屏幕</button></div>
  <div class="r2"><div class="f"><label>停留多久（秒）</label><input type="number" id="zl" step=".5" min="1" value="${(b - a).toFixed(1)}"></div><div class="f"><label>放大倍数</label><input type="number" id="zs" step=".05" min="1" max="4" value="${spot(o).s}"></div></div>
  ${pace('in', '推近用多久')}${pace('out', '拉回用多久')}
  <div class="h">镜头走几个点${q('path')}</div><div class="spots">${L.map((p, n) => `<div class="spot${(sel.q || 0) === n ? ' on' : ''}" data-q="${n}" role="button" tabindex="0"><u>${n + 1}</u>${n ? `<input type="number" step=".5" min=".5" data-qt="${n}" value="${Math.round(p.t * 10) / 10}" aria-label="第几秒走到这里"><span>秒后移过来</span><button class="ghost ic" data-qd="${n}" aria-label="删掉这个点">${I('x', 13)}</button>` : '<span>一开始看这里</span>'}</div>`).join('')}</div>
  <div class="acts"><button id="qa">${I('plus', 13)}再走一个点</button><button id="zp">${I('play', 13)}看一遍效果</button></div>
  <div class="tip">在预览画面里拖黄框选位置，拖四个角改大小，框多大就放多大。</div>`;
}
/** 改完数字先不重画右侧面板，不然正要点的按钮会没掉 */
const quiet = () => { typed = true; try { commit(); } finally { typed = false; } };
/** 放大变短以后，后面走不到的点去掉。返回去掉了几个 */
function trimPath(o) {
  const [a, b] = zoomRange(E.caps, o) || [0, 0], n = o.path?.length || 0; if (!n) return 0;
  o.path = o.path.filter((p) => p.t <= b - a - 0.5 + 1e-6); const cut = n - o.path.length; if (!o.path.length) delete o.path;
  if (cut) { if (sel) sel.q = 0; toast(`停留变短了，后面 ${cut} 个点走不到，去掉了。可以撤销`, 'tip'); } return cut;
}
function zoomBind(d, o) {
  $$('[data-fm]', d).forEach((b) => (b.onclick = () => { if (b.dataset.fm === '1') o.full = true; else { delete o.full; for (const p of [o, ...(o.path || [])]) p.s = Math.max(1.1, p.s); } commit(); }));
  const len = () => zoomRange(E.caps, o) || [0, 0];
  $('#zl', d).onchange = (e) => { const [a] = len(), v = Math.max(1, +e.target.value || 1); Object.assign(o, zoomFrom(E.caps, a, Math.min(E.duration, a + v))); if (trimPath(o)) commit(); else quiet(); };
  $('#zs', d).onchange = (e) => { e.target.value = spot(o).s = Math.min(4, Math.max(o.full ? 1 : 1.1, +e.target.value || 1.5)); quiet(); };
  const setP = (k, v, done = commit) => { if (v === 0.7) delete o[k]; else o[k] = v; done(); };
  $$('[data-pc]', d).forEach((b) => (b.onclick = () => setP(b.dataset.pc, +b.dataset.v))); $$('[data-ps]', d).forEach((i) => (i.onchange = () => { const k = i.dataset.ps, v = Math.min(5, Math.max(0, +i.value || 0)); i.value = v; setP(k, v, quiet); $$(`[data-pc="${k}"]`, d).forEach((b) => b.classList.toggle('on', +b.dataset.v === v)); }));
  const go = (n) => { sel.q = n; const [a] = len(); if (playing) stop(); seek(T.INTRO + a + (n ? o.path[n - 1].t : 0) + (o.in ?? 0.7) + 0.05); insp(); follower(); };
  $$('[data-q]', d).forEach((r) => { r.onclick = (e) => { if (!e.target.closest('input,button')) go(+r.dataset.q); }; r.onkeydown = (e) => { if (e.target === r && e.key === 'Enter') go(+r.dataset.q); }; });
  $$('[data-qt]', d).forEach((i) => (i.onchange = () => { const [a, b] = len(), n = +i.dataset.qt - 1, lo = (o.path[n - 1]?.t || 0) + 0.5, hi = (o.path[n + 1]?.t ?? b - a) - 0.5; o.path[n].t = r3(Math.max(0.1, Math.min(hi, Math.max(lo, +i.value || 1)))); i.value = Math.round(o.path[n].t * 10) / 10; quiet(); })); // 只能挪在前后两个点之间
  $$('[data-qd]', d).forEach((b) => (b.onclick = () => { o.path.splice(+b.dataset.qd - 1, 1); if (!o.path.length) delete o.path; sel.q = 0; commit(); }));
  $('#qa', d).onclick = () => { const [a, b] = len(), l = o.path?.[o.path.length - 1] || o, t = r3((l.t || 0) + 2.5); if (a + t + 1.5 > b) Object.assign(o, zoomFrom(E.caps, a, Math.min(E.duration, a + t + 2.5))); (o.path ||= []).push({ t, x: P.layout.out.w - l.x, y: P.layout.out.h - l.y, s: l.s }); sel.q = o.path.length; commit(); go(sel.q); };
  $('#zp', d).onclick = guard(async () => { stop(); const [a, b] = len(); await settle(); seek(T.INTRO + Math.max(0, a - 0.8)); await play(); till = T.INTRO + b + (o.out ?? 0.7) + 0.8; });
}
const capAtNow = () => { let c = E.caps[0]; for (const x of E.caps) if (x.start <= now - T.INTRO + 0.02) c = x; return c; };
function addItem(k, i) {
  const c = capAt(E.caps, i); if (!c) return toast('这句被删掉了，先恢复它', true); const t = c.text.slice(0, 10);
  const o = { chapters: { at: i, title: t, sub: '' }, cards: { at: i, icon: 'spark', title: t, sub: '' }, pops: { at: i, a: t, b: '' }, bubbles: { at: i, text: '划重点！' }, acts: { at: i, act: 'point' }, zooms: { from: i, to: i, dt1: Math.max(1.9, c.end - c.start - 0.6), x: P.layout.out.w / 2, y: P.layout.out.h / 2, s: 1.5 }, wides: { from: i, to: i, dt1: Math.max(9, c.end - c.start) } }[k];
  P.plan[k].push(o); sel = { k, n: P.plan[k].length - 1 }; tab = 'sel'; commit(); seek(T.INTRO + (itemStart(k, o) ?? 0) + 0.9);
}
function moveItem(k, o, t) {
  t = Math.max(0, Math.min(E.duration - 0.1, t));
  if (isSpan(k)) { const [a, b] = zoomRange(E.caps, o); Object.assign(o, zoomFrom(E.caps, t, Math.min(E.duration, t + b - a))); } else Object.assign(o, anchor(E.caps, t));
  commit();
}
function split(o) {
  const el = $(`.s[data-i="${o.i}"] .x`), t = o.text ?? textOf(o, P.clean), pos = caret.i === o.i ? caret.p : 0; if (!pos || pos >= t.length) return toast('先在左边这句话里，把光标点到要拆开的位置', true);
  const mid = r3(o.s + ((o.e - o.s) * pos) / t.length), n = { i: Math.max(...P.sentences.map((x) => x.i)) + 1, s: mid, e: o.e, raw: t.slice(pos), text: t.slice(pos) }; o.text = t.slice(0, pos); o.e = mid; delete o.ce; P.sentences.splice(P.sentences.indexOf(o) + 1, 0, n); commit(); toast('拆开了。拆点是按字数估的，不准就改“原片结束”');
}
const caret = { i: null, p: 0 };
document.addEventListener('selectionchange', () => { const s = getSelection(), x = s.anchorNode?.parentElement?.closest?.('.s .x'); if (x) { caret.i = +x.closest('.s').dataset.i; caret.p = s.anchorOffset; } });
function op(a, b, keep) { const q = (t) => Math.round(t * P.fps) / P.fps; a = Math.max(0, q(a)); b = Math.min(P.dur, q(b)); if (b - a < 0.5 / P.fps) return; (P.ops ||= []).push({ a: r3(a), b: r3(b), keep }); commit(); }
function del() {
  const o = target(); if (!o) return;
  if (sel.k === 's') { o.del = true; commit(); } else if (sel.k === 'seg') { const { src, end } = o; sel = null; op(src, end, false); }
  else if (sel.k === 'range') { const parts = E.segs.map((s) => [Math.max(o.a, s.out), Math.min(o.b, s.out + s.end - s.src), s]).filter(([a, b]) => b > a), q = (t) => Math.round(t * P.fps) / P.fps; sel = null; for (const [a, b, s] of parts) (P.ops ||= []).push({ a: r3(q(s.src + a - s.out)), b: r3(q(s.src + b - s.out)), keep: false }); commit(); }
  else { P.plan[sel.k].splice(sel.n, 1); sel = null; commit(); }
}

// 放大焦点框：拖动选位置，拖角改大小；走几个点时每个点一个框
function follower() {
  const a = $('#aim'), ax = $('#aimx'); if (!a) return; const zr = sel?.k === 'zooms' && target() && zoomRange(E.caps, target()), tm = now - T.INTRO, z = zr && !playing && tm >= zr[0] - 0.2 && tm <= zr[1] + 0.8 && target(); a.classList.toggle('hide', !z); ax.innerHTML = ''; if (!z) return; if (frames.pops) frames.pops.el.style.visibility = 'hidden'; // 框位置时别让转场和金句挡着
  if (sel.q > (z.path?.length || 0)) sel.q = 0;
  const b = P.cfg.style.layout === 'full' ? T.cam.init : { X: T.panel.x, Y: T.panel.y, W: T.panel.w, H: T.panel.h, f: 0, x: 0, y: 0, s: 1 }, k = b.W / P.layout.out.w, O = P.layout.out; boxed(b);
  const at = (p) => { const r = regionOf(z, p.s, T.panel, O); return { left: b.X + Math.min(O.w - r.w, Math.max(0, p.x - r.w / 2)) * k + 'px', top: b.Y + Math.min(O.h - r.h, Math.max(0, p.y - r.h / 2)) * k + 'px', width: r.w * k + 'px', height: r.h * k + 'px' }; };
  Object.assign(a.style, at(spot(z))); const L = [z, ...(z.path || [])]; $('b', a).textContent = L.length > 1 ? (sel.q || 0) + 1 : ''; L.forEach((p, n) => { if (n === (sel.q || 0)) return; const e = document.createElement('div'); e.innerHTML = `<b>${n + 1}</b>`; Object.assign(e.style, at(p)); ax.append(e); });
}
function bindAim() {
  const a = $('#aim'); a.onpointerdown = (e) => {
    a.setPointerCapture(e.pointerId); const z = target(), p = spot(z), O = P.layout.out, d = e.target.getAttribute('d'), s = $('#stage').getBoundingClientRect().width / 1920, k = (P.cfg.style.layout === 'full' ? T.cam.init.W : T.panel.w) / O.w, r = regionOf(z, p.s, T.panel, O), one = regionOf(z, 1, T.panel, O).w;
    const L = Math.min(O.w - r.w, Math.max(0, p.x - r.w / 2)), U = Math.min(O.h - r.h, Math.max(0, p.y - r.h / 2)), x0 = e.clientX, y0 = e.clientY;
    a.onpointermove = (m) => {
      const dx = (m.clientX - x0) / s / k, dy = (m.clientY - y0) / s / k;
      if (!d) { p.x = Math.round(Math.min(O.w - r.w, Math.max(0, L + dx)) + r.w / 2); p.y = Math.round(Math.min(O.h - r.h, Math.max(0, U + dy)) + r.h / 2); return follower(); }
      const w = d.includes('w'), n = d.includes('n'), ox = w ? L + r.w : L, oy = n ? U + r.h : U, R = r.w / r.h, room = Math.min(w ? ox : O.w - ox, (n ? oy : O.h - oy) * R); // 对角那个点不动，按比例缩放
      const want = Math.max(r.w + (w ? -dx : dx), (r.h + (n ? -dy : dy)) * R), nw = Math.min(room, one / (z.full ? 1 : 1.1), Math.max(one / 4, want));
      p.s = Math.round((one / nw) * 100) / 100; p.x = Math.round(ox + (w ? -nw : nw) / 2); p.y = Math.round(oy + ((n ? -nw : nw) / R) / 2); follower();
    }; a.onpointerup = () => { a.onpointermove = a.onpointerup = null; commit(); };
  };
}

/** 在原片画面上框一块。img：用哪张图（不给就用视频第 t 秒）；btns 里的 #c2 是取消 */
function rectUi({ img, t, rect, min = 80, btns }) {
  stop(); $('#cropv')?.remove(); const box = document.createElement('div'); box.id = 'cropv'; let [x, y, w, h] = rect;
  box.innerHTML = `<div id="cropb">${img ? `<img src="${img}" alt="" draggable="false">` : `<video src="/p/${encodeURIComponent(ID)}/work/proxy.mp4?${PV}" muted></video>`}<div id="cropr"><i d="nw"></i><i d="ne"></i><i d="sw"></i><i d="se"></i></div></div><div class="acts"><span id="crt" style="align-self:center;color:var(--tx2)"></span>${btns}</div>`;
  $('#view').append(box); const v = $('video,img', box), W = P.vinfo.w, H = P.vinfo.h, view = $('#view'), k = Math.min((view.clientWidth - 40) / W, (view.clientHeight - 80) / H); Object.assign(v.style, { width: W * k + 'px', height: H * k + 'px' }); if (!img) v.currentTime = t;
  const r = $('#cropr', box), up = () => { Object.assign(r.style, { left: x * k + 'px', top: y * k + 'px', width: w * k + 'px', height: h * k + 'px' }); $('#crt', box).textContent = `${Math.round(w)}×${Math.round(h)}`; }; up();
  r.onpointerdown = (e) => { r.setPointerCapture(e.pointerId); const d = e.target.getAttribute('d'), s = [x, y, w, h, e.clientX, e.clientY]; r.onpointermove = (m) => { const dx = (m.clientX - s[4]) / k, dy = (m.clientY - s[5]) / k; if (!d) { x = Math.min(W - w, Math.max(0, s[0] + dx)); y = Math.min(H - h, Math.max(0, s[1] + dy)); } else { let x1 = s[0], y1 = s[1], x2 = s[0] + s[2], y2 = s[1] + s[3]; if (d.includes('w')) x1 = Math.max(0, Math.min(x2 - min, x1 + dx)); else x2 = Math.min(W, Math.max(x1 + min, x2 + dx)); if (d.includes('n')) y1 = Math.max(0, Math.min(y2 - min, y1 + dy)); else y2 = Math.min(H, Math.max(y1 + min, y2 + dy)); [x, y, w, h] = [x1, y1, x2 - x1, y2 - y1]; } up(); }; r.onpointerup = () => (r.onpointermove = null); };
  const e2 = (n) => Math.round(n / 2) * 2; $('#c2', box).onclick = () => box.remove();
  return { box, set: (a) => { [x, y, w, h] = a; up(); }, get: () => [e2(x), e2(y), Math.min(W - e2(x), e2(w)) & ~1, Math.min(H - e2(y), e2(h)) & ~1] };
}

// ---------------- 文字从哪来 ----------------
const hasWords = () => P.sentences.some((x) => !x.noText);
/** 补文字：选一种办法，做完重新自动剪 */
async function wordsUi(why) {
  stop(); if (P.ask) { delete P.ask; snap = JSON.stringify(P); await api('save', { id: ID, p: P }); } // 只自动问一次
  const c = await api('comps'), burn = !!P.burn, edited = hasWords() || P.ops?.length > (P.ops0?.length || 0) || P.sentences.some((x) => x.del);
  const size = (k) => (c[k] ? '' : `<i>要下载约 ${c.mb[k]} MB，只需要一次</i>`), row = (k, ic, t, d, more = '') => `<button class="sc${(burn ? 'ocr' : 'asr') === k ? ' on' : ''}" data-u="${k}"><span class="wi">${I(ic, 19)}</span><span><b>${t}${(burn ? 'ocr' : 'asr') === k ? '<span class="rec">推荐</span>' : ''}</b><small>${d}</small>${more}</span></button>`;
  const L = [row('ocr', 'cc', '读画面上的字幕', burn ? '画面上已经有字幕，直接读出来。原字幕有错字会照抄，进去可以改。' : '没自动发现字幕。画面上要是有，可以自己框给软件看。', size('ocr')), row('asr', 'wave', '本地识别', '听声音出文字，不联网、不花钱。英文和专有名词容易错，改一次以后就记住。', size('asr')), row('jy', 'cut', '送进剪映识别', '软件把视频放进剪映，你点一下“识别字幕”，文字自动拿回来。剪映有的版本要会员。'), row('srt', 'doc', '选字幕文件', '已经有 SRT 就选它。')];
  const d = dialog(`${X()}<h2>文字从哪来？${q('srtfrom')}</h2><p>${why || '有了文字，才能自动删废话、分章节、出字卡和金句。'}</p><div class="scs">${burn ? L.join('') : [L[1], L[0], L[2], L[3]].join('')}</div>${burn && !c.asr ? '<label class="ck" id="wa"><input type="checkbox" id="wb">再装上本地识别，用声音核对、补漏' + size('asr') + '</label>' : ''}${edited ? '<p class="tip" style="color:var(--yel)">做完会重新自动剪，现在手动剪的、改的字会被替换。</p>' : ''}<div class="foot"><button class="ghost l" data-x>${hasWords() ? '取消' : '先不要文字，只剪停顿'}</button><button class="pri" id="go"></button></div>`);
  let use = burn ? 'ocr' : 'asr'; const plus = () => (use === 'ocr' && $('#wb', d)?.checked ? ['ocr', 'asr'] : [use]);
  const pick = (k) => { use = k; $$('[data-u]', d).forEach((b) => b.classList.toggle('on', b.dataset.u === k)); $('#wa', d)?.classList.toggle('hide', k !== 'ocr'); const n = k === 'ocr' || k === 'asr' ? (plus().length > 1 ? (c.ocr ? c.mb.asr : c.mb.both) : c[k] ? 0 : c.mb[k]) : 0; $('#go', d).textContent = k === 'jy' ? '送进剪映' : k === 'srt' ? '选文件' : k === 'ocr' && !burn ? '去框字幕' : n ? `下载并识别（约 ${n} MB）` : '开始识别'; };
  pick(use); $$('[data-u]', d).forEach((b) => (b.onclick = () => pick(b.dataset.u))); if ($('#wb', d)) $('#wb', d).onchange = () => pick(use);
  $('#go', d).onclick = guard(async () => {
    if (use === 'jy') { await settle(); P.wait = await api('tojy', { id: ID, p: P }); snap = JSON.stringify(P); return jyUi(); }
    if (use === 'srt') { const f = (await api('pick', { kind: 'srt' })).files[0]; return f && wordsDo({ use, srt: f }); }
    if (use === 'ocr' && !burn) { close(); const W = P.vinfo.w, H = P.vinfo.h, u = rectUi({ t: outToSrc(E.segs, Math.max(0, now - T.INTRO)), rect: [W * 0.15, H * 0.84, W * 0.7, H * 0.1], min: 16, btns: '<span style="align-self:center;color:var(--tx2)">把黄框拖到字幕上，左右盖住最长的一句</span><button id="c2">取消</button><button class="pri" id="c3">读这一块</button>' }); $('#c3', u.box).onclick = guard(() => { const box = u.get(); u.box.remove(); return wordsDo({ use, box, add: ['ocr'] }); }); return; }
    await wordsDo({ use, add: plus() });
  });
}
async function wordsDo(o) { const id = ID; clearTimeout(jyT); await settle(); const r = await run('补文字', (await api('words', { id, p: P, ...o })).job); if (ID !== id) return; await open(id); toast(`拿到 ${r.n} 句，已经重新剪好${r.mark ? `。有 ${r.mark} 句标黄，建议看一眼` : ''}`); }
/** 等剪映识别完：草稿里一出现字幕就自动取回来 */
let jyT = null;
function jyUi() {
  stop(); counts(); const id = ID, w = P.wait, d = dialog(`${X()}<h2>去剪映点一下“识别字幕”</h2><ol class="steps"><li>打开剪映，在草稿列表里找到 <b>${esc(w.name)}</b>，点开。没看到就重启一下剪映。</li><li>点上面的 <b>文本 → 智能字幕 → 识别字幕 → 开始识别</b>。</li><li>字幕出来后，回到剪映首页，这个草稿会自动保存。</li></ol><div class="tip" id="js">正在等剪映的字幕，拿到会自动接着剪。</div><div class="pg run"><i></i></div><div class="foot"><button class="ghost l" id="j1">换个办法</button><button id="j0">先放一边</button><button id="j2">现在就看看</button></div>`), off = () => ID !== id || P.wait?.dir !== w.dir;
  $('#j0', d).onclick = () => { close(); toast('先剪着，剪映的字幕好了会告诉你', 'tip'); }; $('#j1', d).onclick = guard(async () => { clearTimeout(jyT); close(); delete P.wait; await api('save', { id, p: P }); snap = JSON.stringify(P); await wordsUi(); });
  const look = async (hand) => { // 窗口关了也接着等
    clearTimeout(jyT); if (off()) return; const r = await api('jy', { dir: w.dir }); if (off()) return; if (r.gone) { if (d.isConnected) $('#js', d).textContent = '这个草稿在剪映里被删掉了，点“换个办法”重新选。'; return; }
    if (r.n && d.isConnected) return wordsDo({ use: 'draft' });
    if (r.n && $('#mask').classList.contains('hide') && !review.on) { if (!hasWords()) return wordsDo({ use: 'draft' }); const k = dialog(`<h2>剪映的字幕好了</h2><p>用上以后，会按新字幕重新自动剪一遍，现在的删句和编排会换掉。</p><div class="foot"><button data-x>先不用</button><button class="pri" id="go">用上</button></div>`); $('#go', k).onclick = guard(() => wordsDo({ use: 'draft' })); return; }
    if (hand) toast('草稿里还没有字幕。识别完回到剪映首页，它才会保存', 'tip'); jyT = setTimeout(guard(look), 3000); };
  $('#j2', d).onclick = guard(() => look(true)); guard(look)();
}
/** 改了错字：问一句以后是不是都这样改 */
function offerFix(was, t) {
  const f = $('#fix'), [x] = was === undefined ? [] : fixesOf(was, t).filter(([a]) => !(BOOT.settings.words || []).some((w) => w[0] === a)); if (!x) return;
  f.innerHTML = `<span>以后都这样改？</span><input id="f1" value="${esc(x[0])}" aria-label="错的"><b>→</b><input id="f2" value="${esc(x[1])}" aria-label="对的"><button class="pri" id="f3">记住</button><button class="ghost ic" id="f4" aria-label="不用">${I('x', 14)}</button>`; f.classList.remove('hide');
  const n = () => { const a = $('#f1').value.trim(); return a ? P.sentences.filter((s) => !s.del && !s.noText && textOf(s, P.clean).includes(a)).length : 0; }, lab = () => { const k = n(); $('span', f).textContent = `以后都这样改？${k ? `这里还有 ${k} 处` : ''}`; }; lab(); $('#f1').oninput = lab;
  $('#f4').onclick = () => f.classList.add('hide'); $('#f3').onclick = guard(async () => { const a = $('#f1').value.trim(), b = $('#f2').value.trim(), k = n(); if (!a || a === b) return toast('左边填错的，右边填对的', true); await setWords([...(BOOT.settings.words || []).filter((w) => w[0] !== a), [a, b]]); f.classList.add('hide'); toast(`记住了，所有工程都会把“${a}”改成“${b}”${k ? `，这里顺手改了 ${k} 处` : ''}`); });
}
/** 存错字词表，并用到打开着的工程上 */
async function setWords(L) {
  const old = BOOT.settings.words || []; BOOT.settings.words = L; await api('settings', { words: L }); if (!ID) return;
  const keep = (P.clean?.replace || []).filter(([a, b]) => !old.some((w) => w[0] === a && w[1] === b)); P.clean = { ...P.clean, replace: [...keep, ...L.filter(([a]) => !keep.some((w) => w[0] === a))] };
  const add = L.filter(([a, b]) => !old.some((w) => w[0] === a && w[1] === b)); for (const x of P.sentences) if (x.text) for (const [a, b] of add) x.text = swapWord(x.text, a, b); commit();
}

// ---------------- 画面自带的字幕 ----------------
const BM = { swap: '换成没有字幕的原片', keep: '只留原来那层', blur: '模糊原来那层', both: '两层都显示' };
function burnSec() {
  const b = P.burn, on = burnShown(P); return `<div class="h">画面自带的字幕${q('burn')}</div>` + (!b ? '<div class="tip">没发现。如果预览里看到两层字幕，可以手动框出来。</div><button id="bu2">手动框出来</button>'
    : `<div class="tip">${b.mode ? '现在：' + BM[b.mode] : on ? '<span style="color:var(--yel)">发现了，还没选怎么处理</span>' : '有，但已经被裁掉了，不会重复。'}</div><div class="acts"><button id="bu1" class="${on && !b.mode ? 'pri' : ''}">${b.mode ? '换个办法' : '选怎么处理'}</button><button id="bu2">调整范围</button></div>`);
}
async function burnDo(o) { const id = ID; await settle(); await run('处理画面自带的字幕', (await api('subs', { id, p: P, ...o })).job); await open(id); toast(o.mode === 'swap' ? '换好了，剪好的内容都对齐过去了' : `好了：${BM[o.mode]}`); }
function burnUi() {
  const [x, y, w, h] = P.burn.box, W = P.vinfo.w, H = P.vinfo.h, src = `/p/${encodeURIComponent(ID)}/work/burn.jpg?${PV}`;
  // 只看字幕附近那一块，三张图一对比就明白
  const vw = Math.min(W, Math.max(w * 1.15, H * 0.7)), z = 100 / vw, vh = (vw * 9) / 16, ox = Math.max(0, Math.min(W - vw, x + w / 2 - vw / 2)), oy = Math.max(0, Math.min(H - vh, y + h - vh * 0.82)), pos = (a, b, c, d) => `left:${(a - ox) * z}%;top:${((b - oy) / vh) * 100}%;width:${c * z}%;height:${(d / vh) * 100}%`;
  const pic = (extra) => `<div class="pic"><img src="${src}" alt="" style="${pos(0, 0, W, H)}">${extra}</div>`, cap = E.caps.find((c) => c.text.length > 4)?.text || '软件的字幕';
  const d = dialog(`${X()}<h2>这条视频的画面里已经有字幕了</h2><p>软件再加一层就会重复。留哪一层？以后在右边“画面”里随时能改。</p><div class="opts">
  <button class="opt" data-m="swap">${pic(`<u style="${pos(x, y, w, h)};background:var(--ac);opacity:.18;border-radius:3px"></u><u style="${pos(x, y, w, h)};border:1.5px dashed var(--ac);border-radius:3px"></u>`)}<span class="bd"><b>换成没字幕的原片<span class="rec">效果最好</span></b><small>选同一次录制、没加字幕的那条。按声音自动对齐，剪好的内容都保留。</small></span></button>
  <button class="opt" data-m="keep">${pic('')}<span class="bd"><b>只留原来那层</b><small>画面最干净，不用等。原字幕的错字和样式改不了。</small></span></button>
  <button class="opt" data-m="blur">${pic(`<u style="${pos(x, y, w, h)};backdrop-filter:blur(7px)"></u><s style="top:${((y - oy) / vh) * 100}%;line-height:${(h / vh) * 145}px">${esc(cap)}</s>`)}<span class="bd"><b>模糊原来那层</b><small>换成软件的字幕，错字能改。原来那一条会看不清。</small></span></button></div>
  <div class="foot"><button class="ghost l" id="b9">两层都要，不处理</button><button id="b8">范围不对，调整一下</button></div>`, true);
  $$('[data-m]', d).forEach((b) => (b.onclick = guard(async () => { const m = b.dataset.m; if (m !== 'swap') return burnDo({ mode: m }); const f = (await api('pick', { kind: 'video' })).files[0]; if (f) await burnDo({ mode: 'swap', video: f }); })));
  $('#b9', d).onclick = guard(() => burnDo({ mode: 'both' })); $('#b8', d).onclick = burnBox;
}
/** 手动框自带字幕的位置 */
function burnBox() {
  close(); const b = P.burn, W = P.vinfo.w, H = P.vinfo.h, m = now - T.INTRO, t = m > 0 && m < T.MAIN ? outToSrc(E.segs, m) : P.dur / 2;
  const u = rectUi({ ...(b ? { img: `/p/${encodeURIComponent(ID)}/work/burn.jpg?${PV}` } : { t }), rect: b?.box || [W * 0.2, H * 0.84, W * 0.6, H * 0.1], min: 16, btns: '<span style="align-self:center;color:var(--tx2)">把黄框拖到字幕上，两边留一点余量</span><button id="c2">取消</button><button class="pri" id="c3">就是这里</button>' });
  $('#c3', u.box).onclick = guard(async () => { const box = u.get(); u.box.remove(); if (b?.mode) return burnDo({ mode: b.mode, box }); const id = ID; await settle(); await run('记下字幕位置', (await api('subs', { id, p: P, box, mode: null })).job); await open(id); });
}

// 裁剪原片
function cropUi(n) {
  const g = P.layout.segments[n], W = P.vinfo.w, H = P.vinfo.h, u = rectUi({ t: Math.min(g.e - 0.2, (g.s + g.e) / 2), rect: g.crop, btns: `<button id="c1">不裁</button><button id="c2">取消</button>${P.layout.segments.length > 1 ? '<button id="c4">同类画面都这样裁</button>' : ''}<button class="pri" id="c3">确定</button>` }), box = u.box;
  const done = (all) => { const c = u.get(), old = P.layout.out; P.layout.segments.forEach((s, i) => { if (i === n || (all && s.mode === g.mode)) s.crop = c.slice(); });
    // 素材统一画幅跟着占时最长的裁法走
    const tot = new Map(); P.layout.segments.forEach((s) => { const a = (s.crop[2] / s.crop[3]).toFixed(3); tot.set(a, (tot.get(a) || 0) + s.e - s.s); }); const a = +[...tot].sort((p, q) => q[1] - p[1])[0][0]; let ow, oh; if (a * 1080 <= 1920) { oh = 1080; ow = Math.round((1080 * a) / 2) * 2; } else { ow = 1920; oh = Math.round(1920 / a / 2) * 2; }
    P.layout.out = { w: ow, h: oh }; P.layout.aspect = Math.round((ow / oh) * 10000) / 10000; P.plan.zooms.flatMap((z) => [z, ...(z.path || [])]).forEach((z) => { z.x = Math.round((z.x * ow) / old.w); z.y = Math.round((z.y * oh) / old.h); }); box.remove(); commit(); };
  $('#c1', box).onclick = () => u.set([0, 0, W, H]); $('#c3', box).onclick = () => done(false); if ($('#c4', box)) $('#c4', box).onclick = () => done(true);
}

// ---------------- 时间线 ----------------
let pps = 0, off = 0, hits = [], drag = null;
const cv = $('#cv'), ROW = { seg: [18, 46], cap: [66, 20], chapters: [88, 18], cards: [108, 18], pops: [128, 18], bubbles: [148, 18], acts: [168, 18], zooms: [188, 18], wides: [208, 18] }, LAB = 58;
$('#tlb').innerHTML = `<button class="ghost ic" id="z1" data-tip="缩小">${I('zout', 15)}</button><button class="ghost ic" id="z2" data-tip="放大">${I('zin', 15)}</button><button class="ghost ic" id="z3" data-tip="看全部">${I('fit', 14)}</button><span style="margin-left:6px">拖片段边缘调剪辑点，拖出一段按 Delete 剪掉</span>${q('timeline')}`;
function draw() {
  if (!ID) return; const W = cv.clientWidth, H = cv.clientHeight, D = devicePixelRatio || 1; if (!W) return; if (cv.width !== W * D || cv.height !== H * D) { cv.width = W * D; cv.height = H * D; }
  const min = (W - LAB - 10) / T.TOTAL; if (!pps) { pps = Math.max(min, 22); off = 0; } pps = Math.max(min, Math.min(300, pps)); off = Math.max(0, Math.min(T.TOTAL - (W - LAB - 10) / pps, off));
  const c = cv.getContext('2d'), X = (t) => LAB + (t - off) * pps, IN = T.INTRO; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); c.font = '11px "Microsoft YaHei UI"'; c.textBaseline = 'middle'; hits = [];
  const box = (x, y, w, h, col, txt, on, tc = '#fff') => { if (x > W || x + w < LAB) return; c.fillStyle = col; c.beginPath(); c.roundRect(x, y, Math.max(2, w), h, 4); c.fill(); if (on) { c.strokeStyle = TC.tx; c.lineWidth = 1.5; c.stroke(); } if (txt && w > 16) { c.save(); c.beginPath(); c.rect(Math.max(LAB, x), y, w - 3 - Math.max(0, LAB - x), h); c.clip(); c.fillStyle = tc; c.fillText(txt, Math.max(LAB, x) + 5, y + h / 2 + 0.5); c.restore(); } };
  const st = [0.5, 1, 2, 5, 10, 30, 60, 120, 300].find((s) => s * pps > 60) || 600; c.fillStyle = TC['t-ruler']; for (let t = Math.floor(off / st) * st; t < off + W / pps; t += st) { c.fillText(fmt(t, st < 1 ? 1 : 0), X(t) + 3, 9); c.fillRect(X(t), 4, 1, 12); }
  const [sy, sh] = ROW.seg; if (IN) box(X(0), sy, IN * pps, sh, TC['t-end'], '片头', 0, TC.tx2); if (T.OUTRO) box(X(IN + E.duration), sy, T.OUTRO * pps, sh, TC['t-end'], '片尾', 0, TC.tx2);
  E.segs.forEach((s, n) => { const x = X(IN + s.out), w = (s.end - s.src) * pps; if (x > W || x + w < LAB) return; const on = sel?.k === 'seg' && sel.n === n; c.fillStyle = on ? TC['t-segon'] : TC['t-seg']; c.beginPath(); c.roundRect(x + 0.5, sy, Math.max(1, w - 1.5), sh, Math.min(4, w / 3)); c.fill(); c.fillStyle = TC['t-wave']; for (let px = Math.max(x, LAB); px < Math.min(x + w - 1, W); px += 2) { const a = Math.floor((s.src + (px - x) / pps) * 50), b = Math.max(a + 1, Math.ceil((s.src + (px + 2 - x) / pps) * 50)); let m = 0; for (let i = a; i < b; i++) m = Math.max(m, peaks[i] || 0); const h = (m / 255) * (sh - 4); c.fillRect(px, sy + (sh - h) / 2, 1.4, Math.max(1, h)); } hits.push({ k: 'seg', n, x, w, y: sy, h: sh }); });
  if (sel?.k === 'range') { c.fillStyle = 'rgba(229,83,75,.4)'; c.fillRect(X(IN + sel.a), sy, (sel.b - sel.a) * pps, sh); }
  E.caps.forEach((k) => { const x = X(IN + k.start), w = (k.end - k.start) * pps; box(x + 0.5, ROW.cap[0], w - 1, ROW.cap[1], byI(k.i)?.mark ? TC['t-mark'] : TC['t-cap'], k.text, sel?.k === 's' && sel.i === k.i, TC['t-capt']); hits.push({ k: 'cap', i: k.i, x, w, y: ROW.cap[0], h: ROW.cap[1] }); });
  for (const [k] of kinds()) { const L = P.plan[k].map((o, n) => [itemStart(k, o), o, n]).filter((a) => a[0] !== null).sort((a, b) => a[0] - b[0]); L.forEach(([t, o, n], j) => { const nx = L[j + 1]?.[0] ?? E.duration, end = k === 'chapters' ? nx : k === 'cards' ? Math.min(nx, o.dur ? t + o.dur : 1e9) : isSpan(k) ? zoomRange(E.caps, o)[1] : t + (k === 'pops' ? 2.6 : k === 'bubbles' ? 2.65 : 2.4); const x = X(IN + t), w = Math.max(10, (end - t) * pps - 1); box(x, ROW[k][0], w, ROW[k][1], TC['k-' + k], label(k, o), sel?.k === k && sel.n === n); if (o.path) for (const p of o.path) { c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(X(IN + t + p.t), ROW[k][0] + 3, 2, ROW[k][1] - 6); } hits.push({ k, n, x, w, y: ROW[k][0], h: ROW[k][1], t, end }); }); }
  c.fillStyle = TC.p1; c.fillRect(0, 0, LAB, H); for (const [k, n] of [['seg', '声音'], ['cap', '字幕'], ...kinds()]) { const m = ROW[k][0] + ROW[k][1] / 2; c.fillStyle = k === 'seg' ? TC['t-wave'] : k === 'cap' ? TC['t-ruler'] : TC['k-' + k]; c.beginPath(); c.roundRect(10, m - 4, 8, 8, 2); c.fill(); c.fillStyle = TC.tx2; c.fillText(n, 25, m + 0.5); }
  headLine();
}
function headLine() { let l = $('#ph'); if (!l) { l = document.createElement('div'); l.id = 'ph'; $('#tl').append(l); } const x = LAB + (now - off) * pps; l.style.left = x + 'px'; l.style.display = x < LAB || x > cv.clientWidth ? 'none' : ''; }
function reveal() { const W = cv.clientWidth - LAB, x = (now - off) * pps; if (x < 0 || x > W - 30) { off = Math.max(0, now - (W * 0.15) / pps); draw(); } else headLine(); }
// 播放时让时间线跟着走
setInterval(() => { if (ID && playing) reveal(); }, 60);
const hitAt = (x, y) => { for (const g of [0, 3]) for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (y >= h.y && y < h.y + h.h && x >= h.x - g && x <= h.x + h.w + g && x >= LAB) return h; } return null; }; // 先找正好点中的，再放宽 3 像素
const edge = (h, x) => (!h ? '' : h.k === 'bubbles' || h.k === 'acts' || h.k === 'pops' || h.k === 'chapters' ? '' : Math.abs(x - h.x - h.w) < 6 && h.w > 14 ? 'r' : Math.abs(x - h.x) < 6 && h.w > 14 && h.k !== 'cards' ? 'l' : '');
cv.onpointerdown = (e) => {
  const x = e.offsetX, y = e.offsetY, h = hitAt(x, y), t = off + (x - LAB) / pps; cv.setPointerCapture(e.pointerId); drag = { x0: x, h, e: edge(h, x), t0: t, moved: false };
  if (h && h.k !== 'seg') { stop(); if (h.k === 'cap') select({ k: 's', i: h.i }); else select({ k: h.k, n: h.n }); } else if (!h || !drag.e) seek(t);
};
cv.onpointermove = (e) => {
  const x = e.offsetX; if (!drag) { const h = hitAt(x, e.offsetY); cv.style.cursor = edge(h, x) ? 'ew-resize' : h && h.k !== 'seg' ? 'pointer' : 'default'; return; }
  const dx = (x - drag.x0) / pps, h = drag.h; if (Math.abs(x - drag.x0) > 3) drag.moved = true; if (!drag.moved) return; const t = off + (x - LAB) / pps;
  if (!h) return seek(t); drag.dx = dx;
  if (h.k === 'seg' && !drag.e) { const a = Math.max(0, Math.min(drag.t0, t) - T.INTRO), b = Math.min(E.duration, Math.max(drag.t0, t) - T.INTRO); sel = { k: 'range', a, b }; draw(); return; }
  draw(); const c = cv.getContext('2d'); c.strokeStyle = TC.tx; c.setLineDash([4, 3]); const l = h.x + (drag.e === 'r' ? 0 : dx * pps), r = h.x + h.w + (drag.e === 'l' ? 0 : dx * pps); c.strokeRect(l, h.y, Math.max(2, r - l), h.h); c.setLineDash([]);
};
cv.onpointerup = () => {
  const d = drag; drag = null; if (!d) return; const h = d.h; if (!d.moved) { if (h?.k === 'seg') select({ k: 'seg', n: h.n }); return; }
  if (sel?.k === 'range') { tab = 'sel'; insp(); draw(); return; } if (!h || !d.dx) return draw();
  if (h.k === 'seg') { const s = E.segs[h.n], pv = E.segs[h.n - 1], nx = E.segs[h.n + 1]; if (d.e === 'r') { const n = Math.max(s.src + 0.1, Math.min(nx ? nx.src : P.dur, s.end + d.dx)); n > s.end ? op(s.end, n, true) : op(n, s.end, false); } else { const n = Math.min(s.end - 0.1, Math.max(pv ? pv.end : 0, s.src + d.dx)); n < s.src ? op(n, s.src, true) : op(s.src, n, false); } return draw(); }
  if (h.k === 'cap') { const o = byI(h.i), c = E.caps.find((q) => q.i === h.i), a = c.start + (d.e === 'r' ? 0 : d.dx), b = c.end + (d.e === 'l' ? 0 : d.dx); if (d.e !== 'r') o.cs = r3(outToSrc(E.segs, Math.max(0, a))); if (d.e !== 'l') o.ce = r3(outToSrc(E.segs, Math.min(E.duration, Math.max(a + 0.25, b)))); return commit(); }
  const o = P.plan[h.k][h.n];
  if (h.k === 'cards' && d.e === 'r') { o.dur = r3(Math.max(1, h.end - h.t + d.dx)); return commit(); }
  if (isSpan(h.k) && d.e) { Object.assign(o, zoomFrom(E.caps, d.e === 'l' ? Math.min(h.end - 1, Math.max(0, h.t + d.dx)) : h.t, d.e === 'r' ? Math.max(h.t + 1, h.end + d.dx) : h.end)); trimPath(o); return commit(); }
  moveItem(h.k, o, h.t + d.dx);
};
cv.onpointercancel = () => { drag = null; draw(); };
const zoomTl = (f, x = cv.clientWidth / 2) => { const t = off + (x - LAB) / pps; pps *= f; const min = (cv.clientWidth - LAB - 10) / T.TOTAL; pps = Math.max(min, Math.min(300, pps)); off = t - (x - LAB) / pps; draw(); };
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey) zoomTl(e.deltaY < 0 ? 1.25 : 0.8, e.offsetX); else { off += (e.deltaY + e.deltaX) / pps; draw(); } }, { passive: false });
$('#z1').onclick = () => zoomTl(0.7); $('#z2').onclick = () => zoomTl(1.4); $('#z3').onclick = () => { pps = 0.01; draw(); };

// ---------------- 顶栏 ----------------
function renderAll() { renderList(); if (!typed) insp(); draw(); }
for (const [k, ic, t] of [['bHome', 'home', ''], ['bUndo', 'undo', ''], ['bRedo', 'redo', ''], ['bTpl', 'wand', '重新自动剪'], ['bIn', 'pull', '读回剪映'], ['bDraft', 'draft', '导出剪映草稿'], ['bCover', 'card', '封面'], ['bOut', 'out', '导出视频'], ['bSet', 'gear', ''], ['bHelp', 'help', ''], ['bPrev', 'prev', ''], ['bNext', 'next', ''], ['bTry', 'eye', '试看 10 秒'], ['bReview', 'checks', '快速审核'], ['bWords', 'cc', '补文字']]) $('#' + k).innerHTML = I(ic, t ? 15 : 17) + t;
$('#bPlay').innerHTML = I('play', 18); $('.find').insertAdjacentHTML('afterbegin', I('search')); $('#nm').onclick = () => rename(ID, P.name); $('#bReview').onclick = () => review.go(); $('#bWords').onclick = guard(async () => { await settle(); if (P.wait) jyUi(); else wordsUi(); });
$('#bHome').onclick = guard(async () => { await settle(); home(); });
$('#bUndo').onclick = () => step(undo, redo); $('#bRedo').onclick = () => step(redo, undo);
$('#bPlay').onclick = guard(play); $('#bPrev').onclick = () => jump(-1); $('#bNext').onclick = () => jump(1);
function jump(d) { const m = now - T.INTRO, L = E.caps, n = L.findLastIndex((c) => c.start <= m + 0.05), c = L[Math.max(0, Math.min(L.length - 1, n + d))]; if (c) seek(T.INTRO + c.start); }
$('#bTry').onclick = guard(async () => { stop(); await settle(); const s = Math.max(0, now - 1), r = await run('渲染试看（10 秒）', (await api('render', { id: ID, start: s, end: s + 10 })).job); api('play', { file: r.file }); });
const QN = { hi: ['高清 1080p', '正式发布用'], small: ['更小文件 1080p', '画质略低，方便传给别人'], fast: ['快速样片 720p', '先看整体效果，出得最快'] };
// 导出前检查
function issues() {
  const L = [], add = (ic, t, a, f) => L.push([ic, t, a, f]), width = (t) => [...t].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.58), 0), m = P.sentences.filter((x) => x.mark && !x.del).length;
  if (hasWords() && burnShown(P) && !P.burn.mode) add('bad', '画面里自带字幕，会和软件的字幕重复', '去处理', burnUi);
  if (P.vinfo.h < 720) add('', `原片只有 ${P.vinfo.w}×${P.vinfo.h}，成片会放大，看着偏糊。有更清楚的原片可以换`, '换原片', guard(async () => { const f = (await api('pick', { kind: 'video' })).files[0]; if (f) await burnDo({ mode: 'swap', video: f }); }));
  if (m) add('', `还有 ${m} 句标黄没看，会照现在的样子保留`, '快速审核', () => review.go());
  const long = P.cfg.captions === false ? [] : E.caps.filter((c) => width(c.text) * P.cfg.style.captionSize > T.panel.w * 1.3); if (long.length) add('', `${long.length} 句字幕太长，字会缩得很小，例如“${long[0].text.slice(0, 14)}…”`, '去看第一句', () => { select({ k: 's', i: long[0].i }); seek(T.INTRO + long[0].start + 0.1); });
  const ch = P.plan.chapters.findIndex((c) => width(c.title) > 10); if (ch >= 0) add('', `章节名“${P.plan.chapters[ch].title}”太长，字会缩得很小`, '去改', () => { seek(T.INTRO + (itemStart('chapters', P.plan.chapters[ch]) ?? 0) + 0.9); select({ k: 'chapters', n: ch }); });
  return L;
}
$('#bCover').onclick = guard(async () => { stop(); await settle(); await openCover({ api, dialog, close, run, toast, guard, esc, I, X, $, $$, id: ID, p: P, who: WHOS.find((w) => w.id === P.cfg.who), commit: () => { snap = JSON.stringify(P); clearTimeout(saveT); saveT = setTimeout(flush, 350); } }); });
$('#bOut').onclick = guard(async () => {
  stop(); await settle(); const L = issues(), d = dialog(`<h2>导出视频</h2>${L.map(([k, t, a], n) => `<button class="iss ${k}" data-n="${n}">${I('warn', 17)}<span>${esc(t)}</span><em>${a}</em></button>`).join('') || `<div class="iss good">${I('check', 17)}<span>检查过了，没发现问题</span></div>`}<div class="h" style="margin-top:14px">清晰度${q('quality')}</div><div class="qs">${Object.entries(QN).map(([k, [n, s]]) => `<button class="ql" data-q="${k}"><b>${n}</b><small>${s}</small><em id="e-${k}">正在估时间…</em></button>`).join('')}</div><p class="tip" id="qf" style="margin-top:12px"></p><div class="foot"><button id="s1" class="l" data-h="srt">${I('cc', 15)}只导出字幕</button><button data-x>取消</button><button class="pri" id="go">${L.length ? '就这样导出' : '开始导出'}</button></div>`);
  $$('[data-n]', d).forEach((b) => (b.onclick = () => { close(); L[+b.dataset.n][3](); }));
  let ql = ''; const pickQ = (k) => { ql = k; $$('[data-q]', d).forEach((b) => b.classList.toggle('on', b.dataset.q === k)); $('#qf', d).textContent = `总长 ${fmt(T.TOTAL / speed(), 0)}${speed() > 1 ? `（${speed()} 倍速）` : ''}，30 帧。存在工程文件夹里，叫“${P.name}-精剪${k === 'fast' ? '-样片' : ''}.mp4”，会覆盖上一次的。导出时可以继续剪。`; }; pickQ(QN[BOOT.settings.quality] ? BOOT.settings.quality : 'hi');
  $$('[data-q]', d).forEach((b) => { b.onclick = () => pickQ(b.dataset.q); api('estimate', { id: ID, q: b.dataset.q }).then((r) => { $('em', b).textContent = (r.known ? '约 ' : '大概 ') + say(r.sec); }).catch(() => { $('em', b).textContent = ''; }); });
  $('#s1', d).onclick = guard(async () => { const r = await api('srt', { id: ID }); close(); api('show', r); });
  $('#go', d).onclick = guard(async () => { BOOT.settings.quality = ql; api('settings', { quality: ql }); await api('render', { id: ID, q: ql }); close(); toast('开始导出了，进度在右下角'); watch(); }); $('#go', d).focus();
});
$('#bDraft').onclick = guard(async () => {
  stop(); await settle(); const h = await api('home');
  const d = dialog(`<h2>导出剪映草稿${q('todraft')}</h2><div class="f"><label>草稿名</label><input id="n1" value="${esc(P.name)}-剪映"></div><div class="f"><label>剪映草稿文件夹</label><input id="n2" value="${esc(h.draftRoot || '')}"></div>${P.cfg.ip === 'none' ? '' : '<label class="ck"><input type="checkbox" id="n3" checked>带上小人动画（要多等一会儿）</label>'}<div class="tip">正片、字幕、章节、字卡、金句都是能改的真素材。同名草稿不会被覆盖。草稿要用这个工程里的素材，工程别删。</div><div class="tip">要删片段，最好在这里删。已经在剪映里删了，就保存、关掉草稿，再点“读回剪映”。</div><div class="foot"><button data-x>取消</button><button class="pri" id="go">导出</button></div>`);
  $('#go', d).onclick = guard(async () => { await api('draft', { id: ID, name: $('#n1', d).value, root: $('#n2', d).value.trim(), ip: $('#n3', d)?.checked ?? false }); close(); toast('开始导出草稿了，进度在右下角'); watch(); });
});
$('#bIn').onclick = guard(async () => {
  stop(); await settle(); if (!P.lastDraft) return toast('这个工程还没导出过剪映草稿', true);
  const L = (await api('drafts')).filter((x) => x.name !== P.lastDraft.name), d = dialog(`<h2>读回剪映改动</h2><div class="tip">先在剪映里保存并关掉草稿。加密的草稿会在本机解密，剪映里的草稿不会被改动。</div><div class="f"><label>草稿</label><select id="n1"><option value="${esc(P.lastDraft.dir)}">${esc(P.lastDraft.name)}（上次导出的）</option>${L.map((x) => `<option value="${esc(x.dir)}">${esc(x.name)}</option>`).join('')}</select></div><div class="foot"><button data-x>取消</button><button class="pri" id="go">读回</button></div>`);
  $('#go', d).onclick = guard(async () => { const r = await api('merge', { id: ID, dir: $('#n1', d).value }); P = r.p; sel = null; commit(); dialog(`<h2>读回来了</h2>${r.log.map((l) => `<p>${esc(l)}</p>`).join('')}${r.warn.length ? `<div class="h">没带回来的</div>${r.warn.map((l) => `<p class="tip">${esc(l)}</p>`).join('')}` : ''}${/没有发现改动/.test(r.log.join()) ? '' : '<p class="tip">不满意可以点“撤销”。</p>'}<div class="foot"><button class="pri" data-x>好</button></div>`); });
});

// ---------------- 快速审核标黄 ----------------
const review = {
  on: false, L: [], n: 0, till: 1e9,
  go() { this.L = P.sentences.filter((x) => x.mark && !x.del).map((x) => x.i); if (!this.L.length) return toast('没有标黄的句子了', 'tip'); this.on = true; this.n = 0; counts(); this.play(); },
  end() { if (!this.on) return; this.on = false; this.till = 1e9; stop(); $('#rv').classList.add('hide'); if (ID) counts(); },
  play: guard(async function () {
    const R = review, x = byI(R.L[R.n]); stop(); await settle(); if (!R.on || x !== byI(R.L[R.n])) return;
    const k = R.L.filter((i) => byI(i).mark && !byI(i).del).length, b = $('#rv'); b.classList.remove('hide');
    b.innerHTML = `<div class="rt"><b>${esc(textOf(x, P.clean) || x.raw)}</b><span>${x.del ? '已删' : x.mark ? esc(x.why || '像废话') : '已保留'}　还剩 ${k} 句</span></div><button class="ghost ic" id="r0" data-tip="上一句　←">${I('left')}</button><button class="ghost ic" id="r1" data-tip="重听　R">${I('replay')}</button><button id="r2">保留<kbd>F</kbd></button><button class="dan" id="r3">删除<kbd>D</kbd></button><button class="ghost ic" id="r4" data-tip="退出　Esc">${I('x')}</button>`;
    $('#r0').onclick = () => R.back(); $('#r1').onclick = () => R.play(); $('#r2').onclick = () => R.set(false); $('#r3').onclick = () => R.set(true); $('#r4').onclick = () => R.end();
    select({ k: 's', i: x.i }); if (x.del) return; const a = startOf(x); seek(Math.max(T.INTRO, a - 0.25)); R.till = T.INTRO + srcToOut(E.segs, x.e) + 0.15; await play();
  }),
  set(del) { const x = byI(this.L[this.n]); if (del) x.del = true; else { delete x.del; delete x.mark; delete x.why; } commit(); if (++this.n >= this.L.length) { this.end(); return toast('标黄的都看完了，可以导出了'); } this.play(); },
  back() { if (this.n) { this.n--; const x = byI(this.L[this.n]); if (x.del) { delete x.del; commit(); } this.play(); } },
};

// ---------------- 各栏宽度可以拖 ----------------
const PANE = { lw: [340, 250, 560, 1], rw: [330, 270, 520, -1], th: [262, 170, 420, -1] };
function panes() { for (const k in PANE) $('#edit').style.setProperty('--' + k, (BOOT.settings.pane?.[k] || PANE[k][0]) + 'px'); }
$$('.grip').forEach((g) => {
  const k = g.dataset.grip, [def, lo, hi, dir] = PANE[k], save = (v) => { (BOOT.settings.pane ||= {})[k] = v; panes(); layoutStage(); draw(); };
  g.onpointerdown = (e) => { g.setPointerCapture(e.pointerId); g.classList.add('on'); const at = (m) => (k === 'th' ? m.clientY : m.clientX), a = at(e), v0 = BOOT.settings.pane?.[k] || def; g.onpointermove = (m) => save(Math.round(Math.max(lo, Math.min(hi, v0 + (at(m) - a) * dir)))); g.onpointerup = g.onpointercancel = () => { g.onpointermove = g.onpointerup = null; g.classList.remove('on'); api('settings', { pane: BOOT.settings.pane }); }; };
  g.ondblclick = () => { save(def); api('settings', { pane: BOOT.settings.pane }); };
});


// ---------------- 重新自动剪、模板（在设置的“高级”里） ----------------
$('#bTpl').onclick = guard(async () => {
  stop(); await settle(); if (!hasWords()) return P.wait ? jyUi() : wordsUi('这个工程还没有文字，没法自动剪。先补上文字，补完会自动剪好。');
  const d = dialog(`<h2>重新自动剪${q('recut')}</h2><label class="ck"><input type="checkbox" id="w1">重新删句（手动删的、恢复的和剪辑微调会清掉，改过的字留着）</label><label class="ck"><input type="checkbox" id="w2" checked>重新编排（换掉现在的章节、字卡、金句、放大）</label><p class="tip">做完不满意可以撤销。文字本身不对，就点左边的“重新取文字”。</p><div class="foot"><button class="ghost l" id="w3">重新取文字</button><button data-x>取消</button><button class="pri" id="go">重新剪</button></div>`);
  $('#w3', d).onclick = guard(() => (P.wait ? jyUi() : wordsUi())); $('#go', d).onclick = guard(async () => { const what = { clean: $('#w1', d).checked, plan: $('#w2', d).checked }; if (!what.clean && !what.plan) return toast('至少勾一项', 'tip'); const r = await api('apply', { id: ID, p: P, template: P.template, what }); P = r.p; sel = null; close(); if (JSON.stringify(P) === snap) return toast(`结果和现在一样。${what.clean ? '' : '想连句子一起重删，就把“重新删句”也勾上'}`, 'tip'); commit(); toast(`重新剪好了：删 ${P.sentences.filter((x) => x.del).length} 句，${P.plan.chapters.length} 章，${P.plan.cards.length} 张字卡。可以撤销`); });
});
/** 设置 → 高级：错字词表、自动剪辑的规矩（模板） */
async function advUi() {
  if (ID) await settle(); const h = await api('home'), cur = h.templates.some((t) => t.name === BOOT.settings.template) ? BOOT.settings.template : h.templates.find((t) => /默认/.test(t.name))?.name || h.templates[0].name;
  const d = dialog(`<h2>高级设置</h2><div class="f"><label>错字词表，每行一条：错的 | 对的${q('words')}</label><textarea id="v1" rows="6" spellcheck="false" placeholder="例如：election | Electron">${esc((BOOT.settings.words || []).map((x) => x.join(' | ')).join('\n'))}</textarea></div><div class="acts" style="margin-top:0"><button id="v2">保存词表</button></div><div class="h">自动剪辑的规矩（模板）${q('template')}</div><div class="f"><label>新建工程时用</label><select id="v3">${h.templates.map((t) => `<option ${t.name === cur ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div><div class="acts"><button id="v4">编辑</button>${ID ? '<button id="v5">把当前工程的设置存成新模板</button><button id="v6">用到当前工程</button>' : ''}</div><div class="foot"><button class="pri" data-x>关闭</button></div>`), n = $('#v3', d);
  $('#v2', d).onclick = guard(async () => { const L = $('#v1', d).value.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((x) => x[0] && x.length > 1).map((x) => x.slice(0, 2)); await setWords(L); toast(L.length ? `记住了 ${L.length} 条` : '词表清空了'); });
  n.onchange = guard(async () => { BOOT.settings.template = n.value; await api('settings', { template: n.value }); toast('以后新建工程用“' + n.value + '”'); });
  $('#v4', d).onclick = guard(async () => tplEdit(n.value, await api('tpl', { name: n.value })));
  if (ID) $('#v5', d).onclick = guard(async () => { const t = await api('tpl', { name: P.template }), au = P.series?.auto || {}, own = (v, a, d) => (v && v === a ? d : v); t.cut = { ...P.cut }; t.clean = P.clean?.fillers ? P.clean : t.clean; t.style = { ...P.cfg.style }; t.cfg = { ...t.cfg, kicker: own(P.cfg.kicker, au.kicker, t.cfg?.kicker || ''), tags: P.cfg.tags, org: P.cfg.org, tag: P.cfg.tag, hookLead: P.cfg.hook.lead, outro: { title: P.cfg.outro.title, task: P.cfg.outro.task, end: own(P.cfg.outro.end, au.end, t.cfg?.outro?.end) }, ip: P.cfg.ip, music: P.cfg.music, skin: P.cfg.skin || 'blue', speed: P.cfg.speed, sfx: P.cfg.sfx && { set: P.cfg.sfx.set, over: Object.fromEntries(Object.entries(P.cfg.sfx.over || {}).filter(([, v]) => v !== 'my')) }, theme: { ...P.cfg.theme } }; tplEdit('我的模板', t); });
  if (ID) $('#v6', d).onclick = guard(async () => { const r = await api('apply', { id: ID, p: P, template: n.value, what: { clean: false, plan: true }, style: true }); P = r.p; sel = null; close(); commit(); toast('用上了：版式、配乐、停顿和编排都换了，可以撤销'); });
}
function tplEdit(name, t) {
  const dict = (L, ks) => (L || []).map((x) => ks.map((k) => x[k] || '').join(' | ').replace(/( \| )+$/, '')).join('\n'), un = (v, ks) => v.split('\n').map((l) => l.split('|').map((s) => s.trim())).filter((a) => a[0]).map((a) => Object.fromEntries(ks.map((k, i) => [k, a[i] || ''])));
  const area = (id, l, v, r = 5) => `<div class="f"><label>${l}</label><textarea id="${id}" rows="${r}" spellcheck="false">${esc(v)}</textarea></div>`;
  t.cfg.theme ||= null; const auto = !t.cfg.theme; t.style.layout ||= 'right'; t.pack.zooms ||= { on: true };
  const d = dialog(`<h2>编辑模板</h2><div class="r2"><div class="f"><label>模板名（改名就是另存一份）</label><input id="tn" value="${esc(name)}"></div>${F('说明', 'desc')}</div>
  <div class="h">删句</div><label class="ck"><input type="checkbox" data-b="clean.repeat">删掉重复说的句子</label><label class="ck"><input type="checkbox" data-b="clean.fillerOnly">删掉只有语气词的句子</label><label class="ck"><input type="checkbox" data-b="clean.score">把像废话的句子标黄</label>
  <div class="r2">${F('几分标黄（越小标得越多）', 'clean.scoreMark', 'number', 'step=".25"')}${F('几分直接删', 'clean.scoreDelete', 'number', 'step=".25"')}</div>${F('含这些话就直接删', 'clean.drop', 'list')}${F('含这些话就标黄', 'clean.maybe', 'list')}${F('口头禅', 'clean.fillers', 'list')}<div class="r2">${F('字幕句首去掉', 'clean.head', 'list')}${F('字幕句尾去掉', 'clean.tail', 'list')}</div>${area('t1', '字幕改错字，每行：错的 | 对的', (t.clean.replace || []).map((x) => x.join(' | ')).join('\n'), 3)}
  <div class="h">停顿</div><div class="r3">${F('多安静算停顿（dB）', 'cut.silence_db', 'number')}${F('停多久才剪（秒）', 'cut.silence_min', 'number', 'step=".05"')}${F('剪完留多少（秒）', 'cut.silence_keep', 'number', 'step=".02"')}</div>
  <div class="h">编排</div><div class="r2"><div><label class="ck"><input type="checkbox" data-b="pack.chapters.on">自动分章节</label>${F('大约几秒一章', 'pack.chapters.every', 'number')}</div><div><label class="ck"><input type="checkbox" data-b="pack.cards.on">自动出字卡</label>${F('最少隔几秒一张', 'pack.cards.gap', 'number')}</div><div><label class="ck"><input type="checkbox" data-b="pack.pops.on">自动出金句</label>${F('大约几秒一张', 'pack.pops.every', 'number')}</div><div><label class="ck"><input type="checkbox" data-b="pack.bubbles.on">自动出气泡</label>${F('最少隔几秒一个', 'pack.bubbles.gap', 'number')}</div></div><label class="ck"><input type="checkbox" data-b="pack.hook.on">自动挑片头钩子</label><label class="ck"><input type="checkbox" data-b="pack.zooms.on">录屏里自动放大变化的地方</label><div class="r3">${F('每分钟最多几处全屏', 'pack.zooms.full', 'number', 'min="0" max="4" placeholder="1"')}${F('最少放几倍', 'pack.zooms.min', 'number', 'step=".05" min="1.1" max="3" placeholder="1.25"')}${F('最多放几倍', 'pack.zooms.max', 'number', 'step=".05" min="1.1" max="4" placeholder="2"')}</div>
  ${F('新章节的开头话', 'pack.chapters.cues', 'list')}${F('金句里常有的词', 'pack.pops.cues', 'list')}${area('t2', '字卡词典，每行：听到的词 | 图标 | 标题 | 说明（说明空着就用当时那句话）', dict(t.pack.cards.dict, ['k', 'icon', 'title', 'sub']), 8)}<div class="tip">图标可以填：${Object.keys(ICONS).join('、')}</div>${area('t3', '气泡词典，每行：听到的词 | 气泡文字 | 小人动作（point 指、surprise 惊讶、think 思考、happy 开心、nod 点头）', dict(t.pack.bubbles.dict, ['k', 'text', 'act']))}
  <div class="h">固定文字和版式</div><div class="f"><label>成片样式</label><select data-b="cfg.skin"><option value="">不指定，用上次选的</option>${BOOT.skins.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div><div class="r2">${F('标题上面的小字', 'cfg.kicker')}${F('左上角小标', 'cfg.tag')}${F('机构或课程名', 'cfg.org')}${F('标签', 'cfg.tags', 'list')}${F('钩子引导语', 'cfg.hookLead')}${F('片尾标题', 'cfg.outro.title')}${F('课后任务', 'cfg.outro.task')}${F('结束语', 'cfg.outro.end')}${F('字幕大小', 'style.captionSize', 'number')}<div class="f"><label>版式</label><select data-b="style.layout">${Object.entries(LAYS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></div></div>
  <label class="ck"><input type="checkbox" data-b="style.side">章节和字卡</label><label class="ck"><input type="checkbox" data-b="style.intro">片头</label><label class="ck"><input type="checkbox" data-b="style.outro">片尾</label><label class="ck"><input type="checkbox" data-b="style.sfx">音效</label><label class="ck"><input type="checkbox" id="ti" ${t.cfg.ip !== 'none' ? 'checked' : ''}>角落小人</label><label class="ck"><input type="checkbox" id="ta" ${auto ? 'checked' : ''}>颜色自动取自画面</label>
  <div class="foot"><button class="dan" id="tx" style="margin-right:auto">删除模板</button><button data-x>取消</button><button class="pri" id="go">保存模板</button></div>`, true);
  bind(d, t, () => {});
  $('#go', d).onclick = guard(async () => { t.clean.replace = $('#t1', d).value.split('\n').map((l) => l.split('|').map((s) => s.trim())).filter((a) => a[0] && a.length > 1); t.pack.cards.dict = un($('#t2', d).value, ['k', 'icon', 'title', 'sub']).map((x) => ({ ...x, icon: ICONS[x.icon] ? x.icon : 'spark', title: x.title || x.k })); t.pack.bubbles.dict = un($('#t3', d).value, ['k', 'text', 'act']).map((x) => ({ ...x, act: ACT[x.act] ? x.act : '' })).filter((x) => x.text); t.cfg.ip = $('#ti', d).checked ? 'catboy' : 'none'; if ($('#ta', d).checked) t.cfg.theme = null; else t.cfg.theme ||= ID ? { ...P.cfg.theme } : null; const r = await api('tpl', { name: $('#tn', d).value, save: t }); close(); toast(`模板“${r.name}”已保存`); });
  $('#tx', d).onclick = guard(async () => { if (!confirm(`删除模板“${name}”？删了找不回来。`)) return; await api('tpl', { name, del: true }); close(); toast('已删除'); });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'F1') { e.preventDefault(); return help(); }
  if (e.key === 'Escape') { if ($('#cropv')) return $('#cropv #c2').click(); if ($('.menu')) return $('.menu').remove(); if (!$('#guide').classList.contains('hide')) return $('#g0').click(); if (!$('#help').classList.contains('hide') && $('#mask').classList.contains('hide')) return $('#help').classList.add('hide'); }
  if (!$('#guide').classList.contains('hide')) return;
  if (!ID || !$('#mask').classList.contains('hide')) { if (e.key === 'Escape' && $('#mask [data-x]')) close(); return; }
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
  if (review.on && !typing && !e.ctrlKey) { const f = { f: () => review.set(false), d: () => review.set(true), r: () => review.play(), arrowleft: () => review.back(), escape: () => review.end() }[e.key.toLowerCase()]; if (f) { e.preventDefault(); if (!e.repeat) f(); return; } }
  if (e.ctrlKey && !typing && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? step(redo, undo) : step(undo, redo); } else if (e.ctrlKey && !typing && e.key.toLowerCase() === 'y') { e.preventDefault(); step(redo, undo); }
  else if (typing) return; else if (e.code === 'Space') { e.preventDefault(); if (e.target.tagName === 'BUTTON') e.target.blur(); guard(play)(); } else if (e.key === 'Delete' || e.key === 'Backspace') del(); else if (e.key === 'ArrowLeft') seek(now - (e.shiftKey ? 1 : 1 / 30)); else if (e.key === 'ArrowRight') seek(now + (e.shiftKey ? 1 : 1 / 30));
});
addEventListener('resize', () => { if (ID) { layoutStage(); draw(); } });
window.__kb = { wordsUi, offerFix, advUi, review, dropped, issues, home, get P() { return P; }, get T() { return T; }, get E() { return E; }, get now() { return now; }, get playing() { return playing; }, seek, play, stop, select, open, settle, compareUi, useSkin, get undo() { return undo.length; }, get hits() { return hits; }, itemStart }; // 自动测试用
if (window.desk) document.documentElement.classList.add('desk');
guard(start)();
