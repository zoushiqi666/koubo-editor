// 自己的小人：挑一个、加一个、改一个。图片在这里处理好（去背景、裁圆），存成 webp 再交给服务端
import { SLOTS, svg } from '/engine/gen/ip/pic.mjs';
import { svg as CAT } from '/engine/gen/ip/catboy.mjs';

const MAX = 1600, HINT = { main: '必须有，全身或半身都行', talk: '只有嘴张开，别的和主图一样', point: '讲到画面时', surprise: '讲到意外的事', think: '提出问题时', happy: '讲完、打招呼' };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
/** 有东西的范围 { x, y, w, h }，n 是透明的占多少 */
function bounds(cv) {
  const { width: W, height: H } = cv, a = cv.getContext('2d').getImageData(0, 0, W, H).data; let n = 0, x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[(y * W + x) * 4 + 3] < 24) n++; else { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n: n / (W * H) };
}
/** 纯色底的图（表情包、插画）：从四边往里把底色去掉。底色不纯就返回 null */
export function dropFlat(cv) {
  const { width: W, height: H } = cv, im = cv.getContext('2d').getImageData(0, 0, W, H), a = im.data, edge = []; for (let x = 0; x < W; x++) edge.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) edge.push(y * W, y * W + W - 1);
  const bg = [0, 1, 2].map((k) => edge.map((i) => a[i * 4 + k]).sort((p, r) => p - r)[edge.length >> 1]), far = (i) => Math.hypot(a[i * 4] - bg[0], a[i * 4 + 1] - bg[1], a[i * 4 + 2] - bg[2]);
  if (edge.filter((i) => far(i) < 30).length < edge.length * 0.8) return null;
  const out = new Uint8Array(W * H), st = []; for (const i of edge) if (!out[i] && far(i) < 30) { out[i] = 1; st.push(i); }
  const near = (i) => { const x = i % W; return [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W].filter((j) => j >= 0 && j < W * H); };
  let n = st.length; while (st.length) for (const j of near(st.pop())) if (!out[j] && far(j) < 30) { out[j] = 1; n++; st.push(j); }
  if (n < W * H * 0.04 || n > W * H * 0.97) return null;
  const soft = []; for (let i = 0; i < W * H; i++) if (!out[i] && near(i).some((j) => out[j])) soft.push(i); // 边上一圈半透明，去掉底色的影子
  for (const i of soft) { const t = Math.min(1, far(i) / 110); for (let k = 0; k < 3; k++) a[i * 4 + k] = (a[i * 4 + k] - bg[k] * (1 - t)) / t; a[i * 4 + 3] = t * 255; }
  for (let i = 0; i < W * H; i++) if (out[i]) a[i * 4 + 3] = 0;
  const [c, g] = mk(W, H); g.putImageData(im, 0, 0); return c;
}
const thumb = (w) => { const m = w.poses.main; return `<img alt="" src="${w.url + m.f}"${w.shape === 'round' ? ' class="rd"' : ''}>`; };
/** “画面”页里的那一排 */
export function whoPick(cfg, list, { I, esc, q }) {
  const on = cfg.ip === 'none' ? 'none' : list.some((w) => w.id === cfg.who) ? cfg.who : 'cat', me = list.find((w) => w.id === on), b = (k, pic, n, tip) => `<button data-who="${k}" class="${on === k ? 'on' : ''}"${tip ? ` data-tip="${tip}"` : ''}><span>${pic}</span><b>${n}</b></button>`;
  return `<div class="h">角落小人${q('who')}</div><div class="whos">${b('none', I('x', 20), '不要')}${b('cat', `<svg viewBox="0 0 400 460">${CAT({ main: '#3B6CF6', main2: '#6E95FF', deep: '#1E3FA8', ink: '#1B2440', paper: '#F4F7FF' })}</svg>`, '猫耳帽')}${list.map((w) => b(w.id, thumb(w), esc(w.name), w.gone ? '小人库里已经删了，这个工程留着一份' : '')).join('')}<button data-who="+" data-tip="传一张自己的图片"><span>${I('plus', 20)}</span><b>加自己的</b></button></div>${me && !me.gone ? '<div class="acts"><button data-who="edit">改这个小人、加表情</button></div>' : ''}`;
}

/** 打开编辑窗口。w 不写就是新加；存好、删掉后调 done(小人 | null) */
export async function editWho(ctx, w, def, done) {
  const { api, dialog, close, run, toast, guard, esc, I, X, $, $$ } = ctx, rig = await (await fetch('/engine/gen/ip/rig-pic.js')).text();
  const S = { name: w?.name || '', shape: w?.shape || 'cut', box: w?.box, poses: structuredClone(w?.poses || {}), def: w ? def === w.id : false }; let how = '', src = null; // how：主图是怎么去的底，表情图照着来；src：这次放的主图原图
  const urlOf = (k) => S.poses[k].data || w.url + S.poses[k].f;
  const comp = async () => { const c = await api('covercomp'); return c.ok ? 0 : c.mb; };

  // ---------------- 一张图片进来 ----------------
  async function read(file) {
    const bm = await createImageBitmap(file).catch(() => { throw new Error('这张图片打不开。苹果手机的 HEIC 照片要先转成 JPG'); }), k = Math.min(1, MAX / Math.max(bm.width, bm.height)), [c, g] = mk(Math.max(1, Math.round(bm.width * k)), Math.max(1, Math.round(bm.height * k))); g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, c.width, c.height); return c;
  }
  /** 放进一个格子。cv 是整张画布，b 是留下的那块；圆形的已经裁好 */
  function put(k, cv, b, shape) {
    if (b.w < 8 || b.h < 8) throw new Error('这张图片里没有内容，换一张'); const W = cv.width, H = cv.height, z = Math.min(1, 900 / Math.max(b.w, b.h)), [c, g] = mk(Math.round(b.w * z), Math.round(b.h * z)); g.imageSmoothingQuality = 'high'; g.drawImage(cv, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
    const p = { data: c.toDataURL('image/webp', 0.92), w: b.w, h: b.h };
    if (k === 'main') {
      const old = S.box, rest = Object.keys(S.poses).filter((x) => x !== 'main');
      if (rest.length && shape !== S.shape) { for (const x of rest) delete S.poses[x]; toast('换了形状，表情图要重新放', 'tip'); }
      else for (const x of rest) { const r = S.poses[x]; if (r.dx === undefined) continue; if (old?.W === W && old.H === H) { r.dx += old.x - b.x; r.dy += old.y - b.y; } else { delete r.dx; delete r.dy; } }
      S.shape = shape; S.box = { x: b.x, y: b.y, w: b.w, h: b.h, W, H };
    } else if (S.shape === 'cut' && S.box?.W === W && S.box.H === H) { p.dx = b.x - S.box.x; p.dy = b.y - S.box.y; } // 和主图同一张画布画的，按原来的位置对齐
    S.poses[k] = p; view();
  }
  const cut = (k, cv) => put(k, cv, bounds(cv), 'cut');
  /** 抠图组件去背景 */
  async function matte(k, cv) {
    const mb = await comp(); if (mb && !(await new Promise((ok) => { const d = dialog(`<h2>先下载抠图组件</h2><p>要下载 ${mb} MB，只下这一次。下好以后抠图都在这台电脑上做，图片不会传出去。</p><p class="tip">不想下载，可以裁成圆形头像，或者先在手机、剪映里抠好，存成透明底的 PNG 再放进来。</p><div class="foot"><button id="wn">先不下</button><button class="pri" id="wy">下载并抠图</button></div>`); $('#wn', d).onclick = () => ok(false); $('#wy', d).onclick = () => ok(true); }))) return k === 'main' ? ask(cv) : view();
    let r; try { r = await run('抠掉背景', (await api('whocut', { data: cv.toDataURL('image/jpeg', 0.95) })).job); } catch (e) { toast(e.message, true); return k === 'main' ? ask(cv) : view(); }
    const im = new Image(); im.src = r.url; await im.decode(); const [c, g] = mk(cv.width, cv.height); g.drawImage(im, r.x, r.y); if (k === 'main') how = 'matte'; put(k, c, r, 'cut');
  }
  async function add(k, file) {
    const cv = await read(file); if (k === 'main') src = cv; if (k !== 'main' && !S.poses.main) throw new Error('先放主图');
    if (k !== 'main' && S.shape === 'round') return S.box?.W === cv.width && S.box.H === cv.height ? put(k, cv, S.box, 'round') : round(k, cv);
    if (bounds(cv).n > 0.02) return cut(k, cv);
    if (k === 'main') return ask(cv); const f = how !== 'matte' && dropFlat(cv); return f ? cut(k, f) : matte(k, cv);
  }
  /** 主图有背景：问怎么处理 */
  function ask(cv) {
    const flat = dropFlat(cv), pic = (c) => c.toDataURL('image/webp', 0.8), way = (k, img, t, s) => `<button data-w="${k}"><span class="al"><img alt="" class="${k}" src="${img}"></span><b>${t}</b><small>${s}</small></button>`, p = pic(cv);
    const d = dialog(`<h2>这张图有背景，怎么处理？</h2><div class="wways">${flat ? way('flat', pic(flat), '去掉纯色底', '马上就好，适合插画和表情包') : ''}${way('matte', p, '抠掉背景', '适合照片和复杂背景，在这台电脑上做')}${way('round', p, '裁成圆形头像', '背景留着，加一圈主色')}</div><div class="foot"><button id="wb">返回</button></div>`, true);
    $('#wb', d).onclick = view; $$('[data-w]', d).forEach((b) => (b.onclick = guard(() => (b.dataset.w === 'flat' ? ((how = 'flat'), cut('main', flat)) : b.dataset.w === 'matte' ? matte('main', cv) : round('main', cv)))));
  }
  /** 裁圆：拖动换位置，滑杆放大 */
  function round(k, cv) {
    const R = 280, W = cv.width, H = cv.height, m = Math.min(W, H); let z = 1, x = W / 2, y = H > W ? m / 2 : H / 2;
    const d = dialog(`<h2>裁成圆形头像</h2><p class="tip">拖动图片换位置，滑杆放大。脸放在中间，留一点头顶。</p><canvas id="wr" width="${R * 2}" height="${R * 2}" style="width:${R}px;height:${R}px" tabindex="0" aria-label="头像取景，方向键也能挪"></canvas><input type="range" id="wz" min="1" max="5" step=".02" value="1" aria-label="放大"><div class="foot"><button id="wb">返回</button><button class="pri" id="wo">就用这块</button></div>`), c = $('#wr', d), g = c.getContext('2d');
    const draw = () => { const s = m / z; x = Math.min(W - s / 2, Math.max(s / 2, x)); y = Math.min(H - s / 2, Math.max(s / 2, y)); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(cv, x - s / 2, y - s / 2, s, s, 0, 0, c.width, c.height); return s; }; draw();
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); let a = [e.clientX, e.clientY]; c.onpointermove = (v) => { const s = m / z / R; x -= (v.clientX - a[0]) * s; y -= (v.clientY - a[1]) * s; a = [v.clientX, v.clientY]; draw(); }; c.onpointerup = c.onpointercancel = () => (c.onpointermove = null); };
    const zoom = (v) => { z = Math.min(5, Math.max(1, v)); $('#wz', d).value = z; draw(); }; $('#wz', d).oninput = (e) => zoom(+e.target.value); c.onwheel = (e) => { e.preventDefault(); zoom(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); };
    c.onkeydown = (e) => { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!v) return; e.preventDefault(); x += (v[0] * m) / z / 40; y += (v[1] * m) / z / 40; draw(); };
    $('#wb', d).onclick = () => (k === 'main' && src ? ask(cv) : view()); $('#wo', d).onclick = guard(() => { const s = Math.floor(draw()); put(k, cv, { x: Math.round(x - s / 2), y: Math.round(y - s / 2), w: s, h: s }, 'round'); });
  }

  // ---------------- 主窗口 ----------------
  /** 用真的动作脚本演一遍，看到的就是成片里的样子 */
  function play(box) {
    const C = { main: getComputedStyle(document.documentElement).getPropertyValue('--ac').trim() || '#3B6CF6' }, acts = [[2.6, 'point', 2.2], [5.4, 'surprise', 2], [7.8, 'think', 2.2], [10.4, 'happy', 2.2]];
    box.srcdoc = `<!doctype html><style>*{margin:0}body{overflow:hidden}svg{width:100vw;height:100vh;display:block}</style><script src="/gsap.js"></script><svg viewBox="-20 -10 440 480">${svg(C, S, () => '')}<text id="ip-q" x="44" y="96" font-size="76" font-weight="900" fill="${C.main}" opacity="0">?</text><text id="ip-ex" x="40" y="100" font-size="84" font-weight="900" fill="${C.main}" opacity="0">!</text><g id="ip-spk" opacity="0" fill="#F2B233"><path d="M60 120 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6z"/><path d="M350 170 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4z"/></g></svg><script>const TOTAL=13,SPEECH=[[.3,2.4],[2.8,5],[5.5,7.4],[8,10],[10.5,12.4]],ACTS=${JSON.stringify(acts)},tl=gsap.timeline({repeat:-1});${rig}</script>`;
    box.onload = () => box.contentDocument.querySelectorAll('.pz').forEach((i) => i.setAttribute('href', new URL(urlOf(i.dataset.p), location.href).href));
  }
  function view() {
    const has = S.poses.main, d = dialog(`${X()}<h2>${w ? '改小人' : '加自己的小人'}</h2><div class="wed"><div><div class="wpv">${has ? '<iframe id="wf" title="动起来的样子"></iframe>' : `<span>${I('plus', 40)}放一张图片，<br>这里就会动起来</span>`}</div>${has && src ? '<button id="wh">换个去背景的办法</button>' : ''}</div><div>
      <div class="f"><label>名字</label><input id="wn" maxlength="20" placeholder="我的小人" value="${esc(S.name)}"></div>
      <p class="tip">一张主图就能用。加了别的表情，说到对应的地方会自动换；没加的用主图配动作。</p>
      <div class="wsl">${Object.entries(SLOTS).map(([k, n]) => `<div><button data-sl="${k}" class="${S.poses[k] ? 'al' : ''}" aria-label="放${n}图" data-tip="${S.poses[k] ? '点一下换一张' : '点一下选图片，也能拖进来'}" ${k === 'main' || has ? '' : 'disabled'}>${S.poses[k] ? `<img alt="" src="${urlOf(k)}"${S.shape === 'round' ? ' class="rd"' : ''}>` : I('plus', 22)}</button>${S.poses[k] && k !== 'main' ? `<button class="ghost ic wx" data-rm="${k}" aria-label="拿掉${n}图" data-tip="拿掉这张">${I('x', 13)}</button>` : ''}<b>${n}</b><small>${HINT[k]}</small></div>`).join('')}</div>
      <label class="ck"><input type="checkbox" id="wd" ${S.def ? 'checked' : ''}>新建工程时默认用它</label></div></div>
      <div class="foot">${w ? `<button class="dan l" id="wdel">${I('trash', 14)}删除</button>` : ''}<button data-x>取消</button><button class="pri" id="ws" ${has ? '' : 'disabled'}>${w ? '保存' : '保存并使用'}</button></div><input type="file" id="wi" accept="image/*" hidden>`, true), fi = $('#wi', d);
    const m = $('#mask'); m.ondragenter = m.ondragleave = (e) => $('.wed', m) && e.stopPropagation(); // 这时候拖图片进来是放进格子，不是导入工程
    d.ondragover = (e) => { e.preventDefault(); e.stopPropagation(); }; d.ondrop = guard(async (e) => { e.preventDefault(); e.stopPropagation(); const f = e.dataTransfer.files[0]; if (!f) return; if (has) throw new Error('拖到具体的格子上'); await add('main', f); });
    if (has) play($('#wf', d)); $('#wn', d).oninput = (e) => (S.name = e.target.value); $('#wd', d).onchange = (e) => (S.def = e.target.checked); if ($('#wh', d)) $('#wh', d).onclick = () => ask(src);
    $$('[data-sl]', d).forEach((b) => {
      const k = b.dataset.sl; b.onclick = () => { fi.value = ''; fi.onchange = guard(() => fi.files[0] && add(k, fi.files[0])); fi.click(); };
      b.ondrop = guard(async (e) => { e.preventDefault(); e.stopPropagation(); const f = e.dataTransfer.files[0]; if (f) await add(k, f); });
    });
    $$('[data-rm]', d).forEach((b) => (b.onclick = () => { delete S.poses[b.dataset.rm]; view(); }));
    $('#ws', d).onclick = guard(async (e) => { e.target.disabled = true; try { const r = await api('whosave', { id: w?.id, ...S }); close(); toast(w ? '改好了，用到它的工程都会跟着换' : '小人换好了'); await done(r); } catch (x) { e.target.disabled = false; throw x; } });
    if (w) $('#wdel', d).onclick = () => { const a = dialog(`<h2>删除“${esc(w.name)}”？</h2><p>从小人库里删掉，删了不能恢复。正在用它的工程各留一份，画面不变。</p><div class="foot"><button id="wb">返回</button><button class="dan" id="wy">删除</button></div>`); $('#wb', a).onclick = view; $('#wy', a).onclick = guard(async () => { await api('whodel', { id: w.id }); close(); toast('删掉了'); await done(null); }); };
  }
  view();
}
