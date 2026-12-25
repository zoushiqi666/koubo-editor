// 封面：默认内容、标题候选、断行、9 套版式，拼成一页 HTML（浏览器和 Node 共用，不碰文件）
// p.cover = { base:'shot'|'person', shot:'帧.jpg', t, cut:{f,w,h}, pose, items:[{id,text?,auto?,n?}…从下到上]（n：自己加的第几行字，决定一开始放在哪）, skin?（不写就跟成片样式走）, tw:{ 版式:{ c:{配色}, s:{元素:{c,sc,sw}}, p:{'shot-h':{元素:{dx,dy,k}}} } } }
// 编辑界面和导出用的是同一份 HTML，所以看到什么就导出什么
import { short, textOf } from './core.mjs';
import { svg as CAT } from '../engine/gen/ip/catboy.mjs';
import { still } from '../engine/gen/ip/pic.mjs';

export const SIZE = { h: [1920, 1080], v: [1080, 1920] };
const FONT = { NotoSC: ['NotoSansSC-VF.ttf', '100 900'], NotoSerifSC: ['NotoSerifSC-VF.ttf', '200 900'], KuaiLe: ['ZCOOLKuaiLe.ttf', '400'], WenKai: ['LXGWWenKai-Medium.ttf', '500'] };

// ---------------- 断行：在词的边界上断，挑能放得最大的分法 ----------------
/** 键盘上那些字符（空格到 ~）在几套字体里的宽度，单位 1/100 字号；汉字按一个字宽算 */
const WD = {
  NotoSC: [23, 40, 63, 61, 61, 99, 77, 35, 40, 40, 53, 61, 35, 38, 35, 38, 61, 61, 61, 61, 61, 61, 61, 61, 61, 61, 35, 35, 61, 61, 61, 54, 104, 66, 70, 67, 73, 63, 60, 73, 77, 35, 59, 71, 60, 88, 76, 79, 69, 79, 71, 64, 64, 76, 64, 94, 66, 61, 62, 40, 38, 40, 61, 57, 64, 61, 66, 54, 66, 60, 40, 62, 66, 32, 32, 63, 33, 98, 66, 64, 66, 66, 46, 51, 44, 65, 61, 90, 60, 60, 53, 40, 31, 40, 61],
  NotoSerifSC: [25, 38, 48, 64, 61, 99, 82, 26, 42, 42, 49, 62, 34, 38, 34, 42, 61, 46, 61, 61, 61, 61, 61, 61, 61, 61, 34, 34, 62, 62, 62, 49, 100, 76, 73, 71, 80, 67, 66, 77, 87, 44, 44, 79, 65, 101, 82, 80, 69, 80, 77, 61, 71, 83, 74, 111, 74, 71, 64, 39, 42, 39, 62, 61, 45, 60, 69, 58, 67, 59, 41, 61, 70, 36, 35, 67, 37, 102, 70, 64, 69, 66, 52, 51, 41, 69, 59, 89, 62, 60, 53, 38, 35, 38, 62],
  KuaiLe: [25, 22, 23, 63, 56, 63, 68, 12, 35, 35, 41, 62, 23, 65, 22, 32, 67, 36, 62, 66, 72, 69, 69, 51, 71, 58, 22, 23, 46, 63, 47, 46, 75, 79, 73, 77, 77, 71, 66, 77, 76, 24, 48, 63, 60, 85, 76, 72, 76, 76, 76, 75, 64, 72, 64, 77, 74, 60, 75, 26, 32, 26, 46, 49, 22, 68, 54, 52, 61, 57, 48, 54, 57, 24, 25, 56, 25, 71, 56, 58, 56, 56, 40, 53, 60, 59, 55, 73, 63, 50, 55, 33, 24, 25, 67],
  WenKai: [35, 35, 35, 60, 60, 80, 70, 35, 35, 35, 50, 60, 35, 35, 35, 35, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 35, 35, 60, 60, 60, 60, 78, 69, 65, 70, 73, 64, 58, 75, 70, 30, 49, 63, 55, 86, 74, 74, 62, 74, 64, 62, 58, 71, 62, 88, 60, 60, 60, 35, 35, 35, 60, 50, 50, 57, 57, 53, 57, 54, 37, 58, 59, 26, 30, 51, 26, 82, 59, 56, 57, 58, 43, 51, 36, 59, 49, 73, 50, 50, 49, 35, 35, 35, 60],
};
const wide = (s, font, ls = 0) => { let n = 0; for (const c of s) { const k = c.charCodeAt(0); n += (k > 31 && k < 127 ? WD[font][k - 32] / 100 : 1) + ls; } return n; };
let SEG = null;
/** 切成不能拆开的小块：标点跟着前面的词，“的了吗”这类字不放行首 */
function pieces(t) {
  SEG ||= new Intl.Segmenter('zh', { granularity: 'word' }); const out = [];
  for (const { segment: s } of SEG.segment(t)) { const p = out[out.length - 1]; if (p !== undefined && (/^[\s，。、！？：；,.!?:;）》」』”’)\]%…—~·]/.test(s) || /^[的了吗呢吧啊着过地得们个]$/.test(s) || /[（《「『“‘(\[]$/.test(p) || (/[A-Za-z0-9]$/.test(p) && /^[A-Za-z0-9]/.test(s)) || (/^\d+$/.test(p) && s.length === 1))) out[out.length - 1] += s; else out.push(s); }
  return out;
}
/** 返回 { size, lines:[{a,b}], w, h }：a、b 是原文里的位置，w、h 是占的大小 */
export function fit(text, { w, h, max, font = 'NotoSC', ls = 0, lh = 1.16, rows = 6 }) {
  const hard = text.split('\n'); let best = null;
  const cut = (a, b) => { let x = a, y = b; while (y > x && /[\s，。、；,;]/.test(text[y - 1])) y--; while (x < y && /\s/.test(text[x])) x++; return y > x ? [x, y] : [a, b]; }; // 行尾的逗号句号不显示
  const wd = (a, b) => { const [x, y] = cut(a, b); return Math.max(0.3, wide(text.slice(x, y), font, ls)); };
  const put = (L) => { const mw = Math.max(...L.map(([a, b]) => wd(a, b))), size = Math.min(max, w / mw, h / (L.length * lh)), nice = L.slice(0, -1).every(([, b]) => /[\s，。！？：、,!?:]/.test(text[b - 1])) ? 1.12 : 1, one = L.length > 1 && L.some(([a, b]) => wd(a, b) < 1.6) ? 0.8 : 1, score = size * (L.length > 1 ? nice : 1) * one; if (!best || score > best.score * 1.02) best = { score, size, mw, L }; };
  if (hard.length > 1) { let o = 0; put(hard.map((s) => { const r = [o, o + s.length]; o += s.length + 1; return r; })); } else {
    const P = [0]; for (const s of pieces(text)) P.push(P[P.length - 1] + s.length); const N = P.length - 1; let dp = P.map((b, i) => ({ m: i ? wd(0, b) : 0, L: [[0, b]] }));
    for (let n = 1; n <= Math.min(rows, N); n++) {
      if (n > 1) dp = P.map((b, i) => { let r = { m: 1e9, L: [] }; for (let j = n - 1; j < i; j++) { const m = Math.max(dp[j].m, wd(P[j], b)); if (m < r.m - 1e-6) r = { m, L: [...dp[j].L, [P[j], b]] }; } return r; });
      if (dp[N].m < 1e8) put(dp[N].L);
    }
  }
  const { size, mw, L } = best; return { size: Math.floor(size * 10) / 10, lines: L.map(([a, b]) => cut(a, b)), w: Math.ceil(mw * size), h: Math.ceil(L.length * lh * size) };
}

// ---------------- 默认内容 ----------------
const junkName = (t) => !t || /^[\d\s._()（）年月日时分秒:：-]+$/.test(t) || /^(录屏|录制|屏幕|视频|未命名|新建|成片|VID|IMG|MOV|OBS|Screen)[\d\s_.()（）-]*/i.test(t) || t.length < 3;
const lead = /^(那么|那|好|然后|接下来|首先|所以|其实|就是说?|我们|大家|呢|嗯|啊|来|最后|并且|而且|因为|但是|包括|假如说|比如说|相当于|刚刚|也|这个|呃|我把|你把|我想要?)+/, tail = /(的话|对吧|是吧|来着|这个|那个|然后|就是|呢|啊|吧|阿|了呢|，|。|、|的)+$/;
const trim = (t) => { let s = String(t || '').trim(), n = 5; while (n--) { const r = s.replace(lead, '').replace(tail, '').trim(); if (r === s) break; s = r; } return s; };
/** 标题候选：从钩子、金句、章节名里挑，3~5 句，好的在前 */
export function titleCandidates(p) {
  const H = p.cfg.hook || {}, S = p.sentences || [], a = S.findIndex((x) => x.i === H.from), b = S.findIndex((x) => x.i === H.to), hook = a >= 0 && b >= 0 ? S.slice(Math.min(a, b), Math.max(a, b) + 1).filter((x) => !x.del && !x.noText).map((x) => textOf(x, p.clean)) : [];
  const ch = (p.plan?.chapters || []).map((c) => c.title).filter(Boolean), pops = (p.plan?.pops || []).flatMap((x) => [x.a, x.b]), L = [];
  const add = (t, base) => { t = trim(t); if ([...t].length > 22) t = short(t, 22); const n = [...t].length; if (n < 4 || L.some((x) => x.t.includes(t) || t.includes(x.t))) return; L.push({ t, v: base + (n >= 6 && n <= 16 ? 1.5 : 0) + (/为什么|怎么|如何|别|不要|千万|只要|一定|最好|才|竟然|秒|步|[?？\d]/.test(t) ? 1.5 : 0) - (/(.)\1|什么什么|这一个|那一个|[啊呃嗯阿]/.test(t) ? 2.5 : 0) - (/(我|你|他|是|在|把|给|和|跟|就|都|还|要|有|叫|上|下|之前|时候)$/.test(t) ? 2 : 0) - (/^(你|您|我|他|她|它|讲|说|这|那|每)(?!怎么|为什么)|(?<!为)什么/.test(t) ? 2.5 : 0) }); };
  if (!junkName(p.cfg.title)) add(p.cfg.title, 6); if (!junkName(p.name)) add(p.name, 5);
  hook.forEach((t) => add(t, 3)); pops.forEach((t) => add(t, 2.2)); if (hook.length > 1) add(hook.map(trim).join('，'), 2);
  if (ch.length > 1) { add(`从${ch[0]}到${ch[ch.length - 1]}`.replace(/([\u4e00-\u9fa5])(?=[A-Za-z])|([A-Za-z])(?=[\u4e00-\u9fa5])/g, '$1$2 '), 3.2); add(ch.slice(0, 3).join('、'), 1.6); } (p.plan?.chapters || []).forEach((c) => add(c.title, 1.8));
  return L.sort((x, y) => y.v - x.v).slice(0, 5).map((x) => x.t);
}
/** 默认封面。frame 是 coverframe 接口截好的那帧 { file, t } */
export function defaultCover(p, { skin, colors, frame } = {}) {
  const ch = (p.plan?.chapters || []).map((c) => c.title).filter(Boolean).slice(0, 3).join(' / '), c = p.cfg, tag = c.kicker || c.tag || '', kick = ch || c.org || (c.tags || []).slice(0, 3).join(' / ');
  return { base: 'shot', ...(frame ? { shot: frame.file, t: frame.t } : {}), pose: 'point', ...(skin ? { skin } : {}), ...(skin && colors ? { tw: { [skin]: { c: colors } } } : {}),
    items: [{ id: 'shot' }, { id: 'man' }, ...(kick ? [{ id: 'kick', text: short(kick, 26) }] : []), ...(p.series?.n ? [{ id: 'badge', auto: true }] : tag ? [{ id: 'badge', text: tag }] : []), { id: 'title', text: titleCandidates(p)[0] || p.name || '标题' }] };
}
/** 算出能直接画的封面：没改过就用默认内容；版式和配色没单独选就跟成片样式走；“第 n 集”现填 */
export function coverView(p, { total, frame, who } = {}) { // who：这个工程用的是自己的图片小人
  total ??= +/共 (\d+) 集/.exec(p.series?.auto?.kicker || '')?.[1] || 0; const c = p.cover || defaultCover(p, { frame }), follow = !c.skin || c.skin === (p.cfg.skin || 'blue'), skin = LAYS[c.skin || p.cfg.skin] ? c.skin || p.cfg.skin : 'blue', tw = c.tw?.[skin] || {};
  const T = c.items.find((x) => x.id === 'title')?.text || '', hl = (p.cfg.highlight || []).filter((w) => w.length > 1 && T.includes(w)).sort((a, b) => b.length - a.length)[0] || '';
  const n = p.series?.n, items = c.items.map((x) => (x.auto ? { ...x, text: `第 ${n || 1} 集`, sm: total > 1 ? `共 ${total} 集` : '' } : x));
  return { ...c, who, base: c.base === 'person' && c.cut ? 'person' : 'shot', skin, items, hl, C: { ...LAYS[skin].colors, ...(follow ? p.cfg.theme : {}), ...tw.c } };
}

// ---------------- 小人：把 rig.js 里的动作摆成一张静态图 ----------------
export const POSES = { point: '指向标题', wave: '打招呼', happy: '开心', surprise: '惊讶', think: '思考', sign: '举牌', nod: '站着' };
const POSE = { point: [112, -8, -5, -6, 0, 0, 1], surprise: [52, -52, 0, 0, 0, -8, 1.3], think: [6, -150, 6, 4, -6, -5, 1], happy: [140, -140, -3, 0, 0, -3, 1], nod: [6, -6, 0, -2, 0, 0, 1], sign: [8, -162, -4, 3, 0, -2, 1], wave: [8, -150, -4, 0, 0, -3, 1] };
function cat(C, pose, sign, flip) {
  const [l, r, h, look, ly, brow, eye] = POSE[pose] || POSE.point, joy = pose === 'happy', mouth = joy ? 'grin' : pose === 'surprise' ? 'talk' : 'smile';
  const on = (s, id, a) => s.replace(new RegExp(`(<\\w+ id="${id}")((?: transform="[^"]*")?)([^>]*?)( opacity="[^"]*")?(/?>)`), (_, x, t, m, o, e) => x + a + m + (a.includes('opacity') ? '' : o || '') + e);
  let s = CAT(C); s = on(s, 'ip-armL', ` transform="rotate(${l} 128 324)"`); s = on(s, 'ip-armR', ` transform="rotate(${r} 272 324)"`); s = on(s, 'ip-head', ` transform="rotate(${h} 200 300)"`);
  for (const [id, x] of [['ip-eyeL', 160], ['ip-eyeR', 240]]) s = on(s, id, ` transform="translate(${x + look} ${256 + ly}) scale(${eye})"`);
  for (const id of ['ip-browL', 'ip-browR']) s = on(s, id, ` transform="translate(0 ${brow})"`);
  s = s.replace(/<(\w+) class="(open|shut|joy|smile|talk|grin)"([^>]*?)(?: opacity="[01]")?(\/?)>/g, (_, t, k, m, e) => `<${t} class="${k}"${m} opacity="${+(k === 'open' ? !joy : k === 'joy' ? joy : k === mouth)}"${e}>`);
  for (const [id, v] of [['ip-finger', pose === 'point'], ['ip-sign', pose === 'sign'], ['ip-q', pose === 'think'], ['ip-ex', pose === 'surprise'], ['ip-spk', joy || pose === 'wave']]) s = on(s, id, ` opacity="${+v}"`);
  if (flip) s = `<g transform="translate(400 0) scale(-1 1)">${on(on(on(s, 'ip-signt', ' transform="translate(650 0) scale(-1 1)"'), 'ip-q', ` transform="translate(124 0) scale(-1 1)" opacity="${+(pose === 'think')}"`), 'ip-ex', ` transform="translate(104 0) scale(-1 1)" opacity="${+(pose === 'surprise')}"`)}</g>`; // 朝右站，字不能反
  return `<svg viewBox="0 0 400 460" overflow="visible">${s.replace('font-size="38"', 'font-size="36"').replace('第1章', sign || '看这里')}</svg>`;
}

// ---------------- 版式要用的零件 ----------------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mix = (a, n, b) => `color-mix(in srgb,${a} ${n}%,${b})`;
const lum = (c) => { const m = /^#(..)(..)(..)/.exec(c); return m ? (parseInt(m[1], 16) * 0.3 + parseInt(m[2], 16) * 0.59 + parseInt(m[3], 16) * 0.11) / 255 : 0.5; };
const on = (c, dark = '#14161C') => (lum(c) > 0.62 ? dark : '#FFFFFF'); // 压在这个颜色上看得清的字色
const S = (x, y, w, h, body, vb) => `<svg style="position:absolute;left:${x}px;top:${y}px" width="${w}" height="${h}" viewBox="${vb || `0 0 ${w} ${h}`}" preserveAspectRatio="none">${body}</svg>`;
const B = (x, y, w, h, css) => `<i style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}"></i>`;
const url = (w, h, s) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${s}</svg>`)}")`;
/** 颗粒：噪点铺底，a 是浓淡 */
const grain = (rgb, a, f = '.8') => url(320, 320, `<filter id='a'><feTurbulence type='fractalNoise' baseFrequency='${f}' numOctaves='3' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${rgb[0]} 0 0 0 0 ${rgb[1]} 0 0 0 0 ${rgb[2]} ${a} ${a} 0 0 ${-a * 0.72}'/></filter><rect width='320' height='320' filter='url(#a)'/>`);
/** n 角爆炸贴 */
const burst = (n, r = 0.8, k = 50) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / n) * Math.PI - 1.5708, q = (i % 2 ? r : 1) * k; return `${(50 + Math.cos(a) * q).toFixed(1)},${(50 + Math.sin(a) * q).toFixed(1)}`; }).join(' ');
const bottom = (x, y, w, H) => ({ x, y, w, h: H - y }); // 真人照片一律贴着画面底边，半身照才不会悬空

// ---------------- 9 套版式 ----------------
// lay(x) 返回：每个元素的框 { x,y,w,h, max 最大字号, al 左右对齐, va 上下对齐, c 字色, em 重点词颜色, sc 描边色, sw 描边粗细（字号的百分之几）, r 倾斜 }，under 底下的装饰，mid 压在截图上的装饰，css
// x：C 配色、h 是不是横版、W H、pr 是不是真人底、src 截图地址
export const LAYS = {
  // 蓝色课件：整张蓝底，白字压左边，录屏像投影片一样斜着探出右边
  blue: { name: '蓝色课件', colors: { main: '#2B5FD9', main2: '#4C7DF0', deep: '#1A3A8A', ink: '#1E2230', paper: '#F3F5F9' },
    lay({ C, h, W, H, pr }) {
      const t = on(C.main), Y = lum(C.main) > 0.62 ? C.deep : '#FFD84A';
      return {
        title: { ...(h ? { x: 92, y: 236, w: pr ? 900 : 960, h: 590, max: 300 } : { x: 72, y: 372, w: 936, h: 560, max: 270 }), font: 'NotoSC', lh: 1.17, c: t, em: Y },
        badge: h ? { x: 92, y: 92, w: 560, h: 96, max: 58, c: C.main } : { x: 72, y: 246, w: 600, h: 96, max: 58, c: C.main },
        kick: h ? { x: 96, y: 868, w: 900, h: 80, max: 50, c: t } : { x: 76, y: 962, w: 900, h: 80, max: 50, c: t },
        shot: h ? { x: 1010, y: 116, w: 1040, h: 640, r: 4 } : { x: 74, y: 1100, w: 1080, h: 640, r: -4 },
        man: pr ? (h ? bottom(930, 60, 960, H) : bottom(40, 1056, 1000, H)) : h ? { x: 1300, y: 470, w: 530, h: 610 } : { x: 60, y: 1320, w: 520, h: 600 },
        under: `${S(0, 0, W, H, h ? `<path d="M1130 0H1920V1080H890Z" fill="${C.deep}"/><path d="M1130 0h26L916 1080h-26Z" fill="${Y}"/>` : `<path d="M0 1190L1080 1010V1920H0Z" fill="${C.deep}"/><path d="M0 1190L1080 1010v22L0 1212Z" fill="${Y}"/>`)}
          ${B(0, 0, h ? 900 : W, h ? H : 1010, `background:radial-gradient(circle,${t}2e 0 4px,transparent 5px) 12px 12px/44px 44px;-webkit-mask:linear-gradient(${h ? '200deg' : '160deg'},#000,transparent 46%)`)}
          ${pr ? (h ? B(1010, 150, 900, 900, `border-radius:50%;background:${C.main2}`) + B(960, 100, 1000, 1000, `border-radius:50%;border:5px solid ${t}40`) : B(130, 1040, 820, 820, `border-radius:50%;background:${C.main2}`)) : ''}`,
        css: `.cv{background:${C.main}}
          .badge .in{background:#fff;border-radius:.24em;padding:.12em .5em;box-shadow:.12em .12em 0 ${C.deep}}
          .kick .in{border-left:.16em solid ${Y};padding-left:.45em;font-weight:700}
          .shot .fr{border-radius:26px;border:14px solid #fff;box-shadow:0 40px 80px rgba(6,16,50,.5);background:#fff}`,
      };
    } },
  // 夜间科技：暗房里一块发光的屏幕，透视着往左收，标题压在它前面；四角是瞄准框，底边一条刻度
  tech: { name: '夜间科技', colors: { main: '#22D3EE', main2: '#67E8F9', deep: '#0E7490', ink: '#EAF4FF', paper: '#080E1C' },
    lay({ C, h, W, H, pr }) {
      const k = 46, L = 110, dial = (cx, cy, r) => S(cx - r, cy - r, r * 2, r * 2, `<g fill="none" stroke="${C.main}"><circle cx="200" cy="200" r="196" stroke-width="14" stroke-dasharray="2.4 14" stroke-opacity=".7"/><circle cx="200" cy="200" r="172" stroke-width="2" stroke-opacity=".5"/><circle cx="200" cy="200" r="172" stroke-width="9" stroke-dasharray="250 831" transform="rotate(-70 200 200)"/><circle cx="200" cy="200" r="172" stroke-width="9" stroke-dasharray="90 991" transform="rotate(120 200 200)"/></g><circle cx="200" cy="200" r="160" fill="${C.main}" fill-opacity=".16"/>`, '0 0 400 400');
      return {
        title: { ...(h ? { x: 110, y: 316, w: pr ? 900 : 960, h: 570, max: 310 } : { x: 80, y: 372, w: 920, h: 600, max: 280 }), font: 'NotoSC', lh: 1.14, va: h ? 'b' : 't', c: '#FFFFFF', em: C.main },
        badge: h ? { x: 110, y: 104, w: 700, h: 96, max: 60, c: C.main } : { x: 80, y: 244, w: 700, h: 96, max: 60, c: C.main },
        kick: h ? { x: 110, y: 912, w: 1000, h: 72, max: 46, c: C.main2 } : { x: 80, y: 996, w: 820, h: 72, max: 46, c: C.main2 },
        shot: h ? { x: 800, y: 70, w: 1130, h: 690 } : { x: -20, y: 1090, w: 1120, h: 660 },
        man: pr ? (h ? bottom(960, 70, 920, H) : bottom(40, 1080, 1000, H)) : h ? { x: 1390, y: 510, w: 470, h: 540 } : { x: 540, y: 1320, w: 490, h: 560 },
        under: `${B(0, 0, W, H, `background:radial-gradient(${h ? '1100px 800px at 82% 40%' : '1000px 1000px at 50% 74%'},${mix(C.main, 34, C.paper)},transparent 72%),linear-gradient(${C.main}12 2px,transparent 2px) 0 0/72px 72px,linear-gradient(90deg,${C.main}12 2px,transparent 2px) 0 0/72px 72px`)}
          ${pr ? (h ? dial(1420, 600, 490) : dial(540, 1470, 500)) : ''}`,
        mid: `${B(0, 0, W, H, h ? (pr ? '' : `background:linear-gradient(90deg,${C.paper} 32%,${C.paper}d8 50%,transparent 68%)`) : (pr ? '' : `background:linear-gradient(180deg,transparent 78%,${C.paper} 99%)`))}
          ${pr ? '' : h ? dial(1625, 1020, 270).replace('<svg style="', '<svg style="transform:scaleY(.26);') : dial(785, 1850, 270).replace('<svg style="', '<svg style="transform:scaleY(.26);')}
          ${[[k, k, 1, 1], [W - k - L, k, -1, 1], [k, H - k - L, 1, -1], [W - k - L, H - k - L, -1, -1]].map(([x, y, a, b]) => S(x, y, L, L, `<path d="M4 ${L}V4H${L}" fill="none" stroke="${C.main}" stroke-width="9"/>`).replace('<svg style="', `<svg style="transform:scale(${a},${b});`)).join('')}
          ${B(k + L + 40, H - k - 26, W - 2 * (k + L + 40), 26, `background:repeating-linear-gradient(90deg,${C.main}99 0 3px,transparent 3px 24px)`)}`,
        css: `.cv{background:${C.paper}} .title .in{text-shadow:0 0 .3em ${C.paper},0 0 .12em ${C.paper}} .title em{text-shadow:0 0 .35em ${C.main}99}
          .badge .in{border:.07em solid ${C.main};padding:.1em .42em;background:${C.main}26} .kick .in{font-weight:600;letter-spacing:.04em} .kick p:before{content:'';display:inline-block;width:.5em;height:.5em;background:${C.main};margin-right:.45em}
          .shot .fr{border:5px solid ${C.main};box-shadow:0 0 90px ${C.main}88,0 0 14px ${C.main};transform:perspective(2000px) ${h ? 'rotateY(-24deg) rotateX(3deg)' : 'rotateX(16deg)'} scale(.94)} .cutm{filter:drop-shadow(0 0 26px ${C.main}aa)}`,
      };
    } },
  // 杂志纸感：宋体大字占满米白纸，右边（竖版在下边）一整幅朱红，照片像印刷贴图一样骑在交界上
  mag: { name: '杂志纸感', colors: { main: '#C8321F', main2: '#E0503A', deep: '#8E1F12', ink: '#1F1B16', paper: '#F4EEE2' },
    lay({ C, h, W, H, pr }) {
      const X = pr ? 1090 : 1270, Y = pr ? 1080 : 1230, rule = (x, y, w) => B(x, y, w, 16, `border-top:7px solid ${C.ink};border-bottom:2px solid ${C.ink}`);
      return {
        title: { ...(h ? { x: 88, y: 250, w: pr ? X - 150 : 896, h: 640, max: 320 } : { x: 72, y: 372, w: 936, h: pr ? 580 : 440, max: 270 }), font: 'NotoSerifSC', lh: 1.2, va: 'm', c: C.ink, em: C.main },
        badge: h ? { x: 88, y: 104, w: 700, h: 104, max: 70, c: C.main } : { x: 72, y: 236, w: 700, h: 100, max: 66, c: C.main },
        kick: h ? { x: 88, y: 934, w: X - 170, h: 70, max: 44, c: C.ink } : { x: 72, y: pr ? 975 : 838, w: 900, h: 70, max: 44, c: C.ink },
        shot: h ? { x: 1010, y: 170, w: 850, h: 520 } : { x: 110, y: 960, w: 900, h: 560 },
        man: pr ? (h ? bottom(1010, 60, 900, H) : bottom(50, 1060, 980, H)) : h ? { x: 1410, y: 560, w: 460, h: 520 } : { x: 560, y: 1360, w: 480, h: 560 },
        under: `${B(0, 0, W, H, `background:${grain([0.35, 0.25, 0.12], 0.26)}`)}
          ${h ? B(X, 0, W - X, H, `background:${C.main}`) + rule(88, 56, X - 150) + B(88, 1026, X - 150, 2, `background:${C.ink}`) : B(0, Y, W, H - Y, `background:${C.main}`) + rule(72, 188, 936)}
          ${h ? B(pr ? 1190 : 1500, pr ? 170 : 560, pr ? 640 : 560, pr ? 640 : 560, `border-radius:50%;background:${pr ? C.paper : C.deep}`) : B(pr ? 190 : 620, pr ? 1120 : 1400, pr ? 700 : 520, pr ? 700 : 520, `border-radius:50%;background:${pr ? C.paper : C.deep}`)}`,
        css: `.cv{background:${C.paper}} .badge .in{font-family:NotoSerifSC,NotoSC;font-weight:900} .badge small{font-weight:700;color:${C.ink}} .kick .in{font-family:NotoSerifSC,NotoSC;font-weight:700}
          .shot .fr{border:16px solid #fff;outline:3px solid ${C.ink};box-shadow:26px 26px 0 ${C.ink}}`,
      };
    } },
  // 手账贴纸：方格纸上的拍立得、胶带、便利贴；标题每行垫一条荧光笔，小人和人像都带白边，像剪下来的贴纸
  note: { name: '手账贴纸', colors: { main: '#E8663D', main2: '#F6A04D', deep: '#B8431F', ink: '#3A2E27', paper: '#FBF6EA' },
    lay({ C, h, W, H, pr }) {
      const M = '#A9DFC6', P = '#F9BDB7', Y = '#FFE27A', tape = (x, y, w, r, c) => B(x, y, w, 62, `transform:rotate(${r}deg);opacity:.92;background:repeating-linear-gradient(120deg,rgba(255,255,255,.4) 0 12px,transparent 12px 28px),${c};clip-path:polygon(0 0,2% 25%,0 50%,2% 75%,0 100%,100% 100%,98% 75%,100% 50%,98% 25%,100% 0)`);
      const star = (x, y, s, c, r) => S(x, y, s, s, `<path transform="rotate(${r} 30 30)" d="M30 5L37 22 55 24 41 36 46 54 30 44 14 54 19 36 5 24 23 22Z" fill="${c}" stroke="#fff" stroke-width="6" stroke-linejoin="round" style="paint-order:stroke"/>`, '-4 -4 68 68');
      return {
        title: { ...(h ? { x: 930, y: 250, w: 900, h: 560, max: 290 } : { x: 76, y: 392, w: 928, h: 530, max: 270 }), font: 'KuaiLe', lh: 1.24, c: C.ink, em: C.main, sc: '#FFFFFF', sw: 5 },
        badge: h ? { x: 936, y: 90, w: 640, h: 110, max: 64, c: on(C.main), r: -3 } : { x: 84, y: 244, w: 640, h: 110, max: 64, c: on(C.main), r: -3 },
        kick: h ? { x: 940, y: 862, w: 860, h: 80, max: 52, c: C.ink } : { x: 90, y: 950, w: 900, h: 80, max: 52, c: C.ink },
        shot: h ? { x: 76, y: 96, w: 790, h: 590, r: -5 } : { x: 100, y: 1090, w: 850, h: 610, r: -4 },
        man: pr ? (h ? bottom(20, 70, 900, H) : bottom(50, 1060, 980, H)) : h ? { x: 330, y: 520, w: 490, h: 560, flip: 1 } : { x: 550, y: 1370, w: 480, h: 550 }, ring: ['#FFFFFF', 1.4],
        under: `${B(0, 0, W, H, `background:linear-gradient(${C.ink}14 3px,transparent 3px) 0 0/60px 60px,linear-gradient(90deg,${C.ink}14 3px,transparent 3px) 0 0/60px 60px`)}
          ${pr ? (h ? B(40, 170, 860, 860, `border-radius:50%;background:radial-gradient(circle,#fff9 0 7px,transparent 8px) 0 0/44px 44px,${M}`) : B(120, 1060, 840, 840, `border-radius:50%;background:radial-gradient(circle,#fff9 0 7px,transparent 8px) 0 0/44px 44px,${M}`)) : h ? B(-90, 480, 760, 760, `border-radius:50%;background:${M}`) : B(480, 1330, 700, 700, `border-radius:50%;background:${M}`)}
          ${h ? tape(1480, 1000, 520, -8, P) : tape(-70, 1800, 480, -9, P)}`,
        mid: h ? `${pr ? '' : tape(330, 70, 260, -7, Y)}${star(pr ? 60 : 170, pr ? 120 : 800, 120, C.main2, 12)}${star(1760, 110, 86, C.main, -14)}` : `${pr ? '' : tape(390, 1066, 260, -7, Y)}${star(920, 270, 100, C.main2, 12)}${star(60, 1040, 76, C.main, -14)}`,
        css: `.cv{background:${C.paper}} .title p{background:linear-gradient(transparent 58%,${Y} 0 94%,transparent 0);padding:0 .1em;margin:0 -.1em}
          .badge .in{font-family:KuaiLe,NotoSC;font-weight:400;padding:.16em .7em;background:repeating-linear-gradient(120deg,rgba(255,255,255,.22) 0 10px,transparent 10px 26px),${C.main};clip-path:polygon(0 0,1.6% 25%,0 50%,1.6% 75%,0 100%,100% 100%,98.4% 75%,100% 50%,98.4% 25%,100% 0)}
          .kick .in{font-family:WenKai,NotoSC;font-weight:500;-webkit-text-stroke:.02em}
          .shot .fr{border:20px solid #fff;border-bottom-width:84px;box-shadow:0 18px 44px rgba(70,50,30,.35)}`,
      };
    } },
  // 极简全屏：录屏铺满压暗，一根细线、一行大字落在左下角
  full: { name: '极简全屏', colors: { main: '#FFD35C', main2: '#FFE08A', deep: '#C99A1E', ink: '#FFFFFF', paper: '#0E0F12' },
    lay({ C, h, W, H, pr, src }) {
      const y = h ? 872 : pr ? 1010 : 1240;
      return {
        title: { ...(h ? { x: 96, y: 300, w: pr ? 950 : 1240, h: 530, max: 330 } : { x: 72, y: y - 600, w: 936, h: 560, max: 290 }), font: 'NotoSC', lh: 1.14, va: 'b', c: C.ink, em: C.main },
        badge: h ? { x: 96, y: 90, w: 700, h: 80, max: 60, c: C.main } : { x: 72, y: 246, w: 700, h: 80, max: 58, c: on(C.main, C.paper) },
        kick: h ? { x: 96, y: 912, w: 1080, h: 76, max: 48, c: C.ink } : { x: 72, y: y + 32, w: 900, h: 76, max: 48, c: C.ink },
        shot: h ? { x: 0, y: 0, w: W, h: H } : { x: 0, y: 0, w: W, h: 608 },
        man: pr ? (h ? bottom(990, 50, 900, H) : bottom(40, 1120, 1000, H)) : h ? { x: 1420, y: 530, w: 480, h: 550 } : { x: 540, y: 1330, w: 510, h: 590 },
        under: pr ? (h ? B(1180, 0, 740, H, `background:${C.main}`) : B(0, 1200, W, 720, `background:${C.main}`)) : h ? '' : B(0, 0, W, H, `background:${src ? `url('${src}')` : C.paper} center/cover;filter:blur(34px) brightness(.4)`),
        mid: `${pr ? '' : B(0, 0, W, H, h ? `background:linear-gradient(90deg,${C.paper}f2 12%,${C.paper}b8 46%,${C.paper}40 80%),linear-gradient(0deg,${C.paper}e6,transparent 60%)` : `background:linear-gradient(180deg,${C.paper}99,${C.paper}30 12%,${C.paper}d9 31%,${C.paper}f2 66%,${C.paper}80)`)}
          ${B(0, y, h ? (pr ? 1180 : 1330) : 1008, 7, `background:${C.main}`)}`,
        css: `.cv{background:${C.paper}} .badge .in{font-weight:800${h ? '' : `;background:${C.main};padding:.1em .5em`}} .kick .in{font-weight:600;opacity:.92} .shot .fr{border:0}`,
      };
    } },
  // 发布会：全黑舞台，一束光打在人身上，超大白字，其余全空着
  keynote: { name: '发布会', colors: { main: '#2997FF', main2: '#6CB8FF', deep: '#0A5FB8', ink: '#F5F5F7', paper: '#0B0B0F' },
    lay({ C, h, W, H, pr }) {
      const cx = h ? (pr ? 1440 : 1370) : 540, fy = h ? (pr ? 1000 : 1020) : 1800, r = h ? (pr ? 520 : 480) : (pr ? 560 : 400);
      return {
        title: { ...(h ? (pr ? { x: 110, y: 210, w: 1000, h: 620, max: 380 } : { x: 104, y: 176, w: 1720, h: 440, max: 400 }) : { x: 72, y: 330, w: 936, h: 560, max: 330 }), font: 'NotoSC', lh: 1.12, va: 'm', c: C.ink, em: C.main2 },
        badge: h ? { x: 114, y: 104, w: 700, h: 70, max: 54, c: mix(C.ink, 62, C.paper) } : { x: 76, y: 236, w: 700, h: 70, max: 54, c: mix(C.ink, 62, C.paper) },
        kick: h ? { x: 114, y: pr ? 890 : 900, w: pr ? 900 : 700, h: 70, max: 48, c: mix(C.ink, 62, C.paper) } : { x: 76, y: 918, w: 900, h: 70, max: 48, c: mix(C.ink, 62, C.paper) },
        shot: h ? { x: 900, y: 672, w: 580, h: 330 } : { x: 180, y: 1040, w: 720, h: 408 },
        man: pr ? (h ? bottom(980, 70, 920, H) : bottom(40, 1030, 1000, H)) : h ? { x: 1450, y: 590, w: 380, h: 437 } : { x: 305, y: 1330, w: 470, h: 540 },
        under: `${S(0, 0, W, H, `<defs><linearGradient id="kn-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="${C.main2}" stop-opacity=".26"/><stop offset="1" stop-color="${C.main2}" stop-opacity=".12"/></linearGradient><filter id="kn-f" x="-30%" width="160%"><feGaussianBlur stdDeviation="${h ? 22 : 26}"/></filter><radialGradient id="kn-g"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="${C.main2}" stop-opacity=".55"/><stop offset="1" stop-color="${C.main}" stop-opacity="0"/></radialGradient></defs>
          <path d="M${cx - 60} -40H${cx + 60}L${cx + r} ${fy}H${cx - r}Z" fill="url(#kn-b)" filter="url(#kn-f)"/><ellipse cx="${cx}" cy="${fy}" rx="${r * 1.12}" ry="${h ? 74 : 92}" fill="url(#kn-g)"/>`)}`,
        css: `.cv{background:${C.paper}} .badge .in{font-weight:600} .kick .in{font-weight:500}
          .shot .fr{border:0;border-radius:14px;box-shadow:0 0 0 3px #ffffff30,0 0 100px ${C.main}80}`,
      };
    } },
  // 综艺花字：放射黄底、网点、爆炸贴，标题一字一歪，粗黑边加厚投影
  variety: { name: '综艺花字', colors: { main: '#FF2E5F', main2: '#1CC3F2', deep: '#7A35F0', ink: '#1B1036', paper: '#FFD61F' },
    lay({ C, h, W, H, pr }) {
      const K = C.ink, cx = h ? 60 : 50, cy = h ? 44 : 70, bolt = (x, y, s, r, c) => S(x, y, s, s, `<path transform="rotate(${r} 50 50)" d="M58 4L18 56H46L36 96 82 40H54Z" fill="${c}" stroke="${K}" stroke-width="7" stroke-linejoin="round"/>`, '0 0 100 100');
      return {
        title: { ...(h ? { x: 76, y: 600, w: 1770, h: 400, max: 330, va: 'b', r: -2 } : { x: 80, y: 400, w: 920, h: 560, max: 280, va: 'm', r: -5 }), font: 'NotoSC', lh: 1.2, al: h ? 'c' : 'l', c: '#FFFFFF', em: C.main, sc: K, sw: 9, jump: 1 },
        badge: h ? { x: 90, y: 90, w: 380, h: 250, max: 92, c: '#FFFFFF', r: -8, al: 'c', va: 'm', sq: 1 } : { x: 700, y: 200, w: 330, h: 210, max: 74, c: '#FFFFFF', r: 8, al: 'c', va: 'm', sq: 1 },
        kick: h ? { x: 80, y: 448, w: 660, h: 100, max: 54, c: C.paper, r: -2 } : { x: 80, y: 990, w: 900, h: 100, max: 56, c: C.paper, r: -2 },
        shot: h ? { x: 560, y: 60, w: 880, h: 570, r: -4 } : { x: 90, y: 1130, w: 900, h: 560, r: -5 },
        man: pr ? (h ? bottom(700, 36, 1000, H) : bottom(50, 1104, 980, H)) : h ? { x: 1270, y: 130, w: 580, h: 667 } : { x: 540, y: 1360, w: 490, h: 560 }, ring: ['#FFFFFF', 1.8],
        under: `${B(0, 0, W, H, `background:repeating-conic-gradient(from 4deg at ${cx}% ${cy}%,${C.paper} 0 9deg,${mix(C.paper, 74, '#FFFFFF')} 9deg 18deg)`)}
          ${B(0, h ? 560 : 1280, W, h ? 520 : 640, `background:radial-gradient(circle,${C.main} 0 9px,transparent 10px) 0 0/34px 34px;-webkit-mask:linear-gradient(0deg,#000,transparent 78%);opacity:.75`)}
          ${pr ? (h ? S(660, 10, 1080, 1080, `<polygon points="${burst(22, 0.86)}" fill="${C.main2}" stroke="${K}" stroke-width="1.1"/>`, '0 0 100 100') : S(20, 1000, 1040, 1040, `<polygon points="${burst(22, 0.86)}" fill="${C.main2}" stroke="${K}" stroke-width="1.1"/>`, '0 0 100 100')) : ''}`,
        mid: h ? bolt(pr ? 520 : 480, pr ? 60 : 40, 150, 14, pr ? C.main : C.main2) + bolt(1730, 50, 140, 30, C.main) : bolt(60, 230, 150, -14, C.main2) + bolt(20, 1660, 190, 10, C.main),
        css: `.cv{background:${C.paper}} .title .in{text-shadow:.055em .075em 0 ${K}} .title b{display:inline-block;font-weight:900} .title b:nth-of-type(odd){transform:rotate(-3deg) translateY(-.02em)} .title b:nth-of-type(even){transform:rotate(3deg) translateY(.03em)}
          .badge .in{position:relative;font-weight:900;text-align:center;-webkit-text-stroke:.1em ${K};paint-order:stroke fill} .badge .bst{position:absolute;left:50%;top:50%;width:5.1em;height:3.5em;transform:translate(-50%,-50%);z-index:-1} .badge small{display:block;margin:0;font-weight:800}
          .kick .in{font-weight:900;background:${K};padding:.14em .6em;transform:skewX(-10deg)} .kick p{transform:skewX(10deg)}
          .shot .fr{border:14px solid ${K};outline:10px solid #fff;box-shadow:30px 34px 0 8px ${C.main}}`,
        wrap: { badge: (s) => `<svg class="bst" viewBox="-3 -3 106 106" preserveAspectRatio="none"><polygon points="${burst(14, 0.8)}" fill="${C.main}" stroke="${K}" stroke-width="4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>${s}` },
      };
    } },
  // 代码编辑器：整张就是一个编辑器窗口。集数写在标签页上，标题是带行号的代码，录屏在右边的分栏里，小标是终端里的一行
  code: { name: '代码编辑器', colors: { main: '#4EC9B0', main2: '#DCDCAA', deep: '#C586C0', ink: '#E6EDF3', paper: '#1B1E26' },
    lay({ C, h, W, H, pr }) {
      const bg = lum(C.paper) > 0.4 ? '#1B1E26' : C.paper, ink = lum(C.ink) < 0.6 ? '#E6EDF3' : C.ink, bar = mix(bg, 78, '#000'), ln = mix(bg, 82, '#fff'), top = h ? 0 : 200, tY = h ? 890 : 1060, X = h ? (pr ? 1130 : 1120) : W, K = ['#4FC1FF', C.deep, C.main2, C.main, '#CE9178'];
      const rows = (x, y, n, w, seed) => Array.from({ length: n }, (_, i) => { let u = ((i * 37 + seed) % 5) % 4, o = ''; for (let j = 0; j < 2 + ((i * 7 + seed) % 3); j++) { const l = 60 + ((i * 53 + j * 97 + seed) % 5) * 44; if (u * 46 + l > w) break; o += B(x + u * 46, y + i * 62, l, 24, `border-radius:12px;background:${K[(i + j * 2 + seed) % 5]};opacity:.5`); u += l / 46 + 0.6; } return o; }).join('');
      return {
        title: { ...(h ? { x: 178, y: 170, w: pr ? 930 : 900, h: 650, max: 290 } : { x: 160, y: 392, w: 860, h: 600, max: 250 }), font: 'NotoSC', lh: 1.2, va: 'm', c: ink, em: C.main },
        badge: h ? { x: 232, y: 25, w: 700, h: 70, max: 54, c: ink } : { x: 60, y: 221, w: 700, h: 73, max: 56, c: ink },
        kick: h ? { x: 60, y: 944, w: 1180, h: 84, max: 52, c: ink } : { x: 60, y: 1130, w: 940, h: 80, max: 50, c: ink },
        shot: h ? { x: 1120, y: 124, w: 800, h: 766 } : { x: 90, y: 1270, w: 900, h: 506 },
        man: pr ? (h ? bottom(1010, 90, 900, H) : bottom(50, 1236, 980, H)) : h ? { x: 1420, y: 540, w: 470, h: 540 } : { x: 570, y: 1390, w: 460, h: 530 },
        under: `${B(0, 0, W, top + 124, `background:${bar}`)}${h ? ['#FF5F57', '#FEBC2E', '#28C840'].map((c, i) => B(48 + i * 50, 58, 30, 30, `border-radius:50%;background:${c}`)).join('') : ['#FF5F57', '#FEBC2E', '#28C840'].map((c, i) => B(62 + i * 50, 150, 30, 30, `border-radius:50%;background:${c}`)).join('')}
          ${h ? B(X, 124, 4, tY - 124, `background:${ln}`) + rows(X + 60, 190, 11, 640, 3) : rows(160, 1270, 11, 800, 3)}`,
        mid: `${B(0, tY, W, h ? H - tY : 180, `background:${bar};border-top:4px solid ${ln}`)}${h ? '' : B(0, 1236, W, 4, `background:${ln}`)}`,
        css: `.cv{background:${bg}} .title p{position:relative} .title p:before{content:attr(data-n);position:absolute;right:calc(100% + ${h ? 52 : 44}px);top:0;font-size:${h ? 62 : 56}px;line-height:calc(var(--fs)*1.2);font-weight:500;color:${mix(bg, 62, '#fff')};width:90px;text-align:right}
          .title p:last-child:after{content:'';position:absolute;left:calc(100% + .1em);top:.16em;width:.09em;height:.9em;background:${C.main}}
          .badge .in{font-weight:800;background:${bg};border-top:.11em solid ${C.main};padding:.24em .8em .3em;border-radius:.12em .12em 0 0} .kick .in{font-weight:600} .kick p:before{content:'$ ';color:${C.main}}
          .shot .fr img{object-position:0 0} .shot .fr{border:0;${h ? '' : `border-radius:12px;box-shadow:0 0 0 5px ${ln}`}}`,
      };
    } },
  // 黑板板书：木框黑板，粉笔手写，重点词手画圈，一支箭头指向贴在黑板上的录屏
  board: { name: '黑板板书', colors: { main: '#FFE07A', main2: '#FFB1A8', deep: '#9AD8F2', ink: '#FBF8EE', paper: '#1F4A3B' },
    lay({ C, h, W, H, pr }) {
      const bg = lum(C.paper) > 0.45 ? '#1F4A3B' : C.paper, ink = lum(C.ink) < 0.6 ? '#FBF8EE' : C.ink, f = 44, wood = '#B9824A', chalk = (x, y, w, hh, d, c, sw = 7) => S(x, y, w, hh, `<g filter="url(#bd-r)" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</g>`);
      return {
        title: { ...(h ? { x: 130, y: 276, w: pr ? 850 : 940, h: 540, max: 290 } : { x: 110, y: 420, w: 860, h: 520, max: 260 }), font: 'WenKai', lh: 1.26, va: 'm', c: ink, em: C.main },
        badge: h ? { x: 130, y: 116, w: 640, h: 100, max: 74, c: C.main2 } : { x: 110, y: 262, w: 640, h: 100, max: 72, c: C.main2 },
        kick: h ? { x: 136, y: 866, w: 880, h: 80, max: 56, c: C.deep } : { x: 116, y: 972, w: 850, h: 80, max: 54, c: C.deep },
        shot: h ? { x: 1140, y: 130, w: 690, h: 460, r: 3 } : { x: 130, y: 1130, w: 800, h: 520, r: -3 },
        man: pr ? (h ? bottom(980, 80, 890, H) : bottom(50, 1090, 980, H)) : h ? { x: 1370, y: 525, w: 480, h: 555 } : { x: 540, y: 1370, w: 480, h: 550 },
        under: `<svg width="0" height="0" style="position:absolute"><filter id="bd-r" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="2" seed="3" result="a"/><feDisplacementMap in="SourceGraphic" in2="a" scale="7" result="b"/><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 -3.4 2.75"/><feComposite in="b" operator="in"/></filter></svg>
          ${B(0, 0, W, H, `background:${grain([1, 1, 1], 0.2, '.012 .05')},radial-gradient(${h ? '1300px 800px at 34% 45%' : '900px 1000px at 50% 35%'},${mix(bg, 86, '#fff')},transparent),${bg}`)}
          ${pr ? (h ? chalk(1000, 110, 820, 860, `<path d="M90 230L250 90M90 90L250 230M560 90h170v170H560Z M620 660q60-190 150-10M60 520q70-80 130 0t130 0" />`, `${ink}`, 8) : chalk(90, 1090, 900, 700, `<path d="M50 170L190 50M50 50L190 170M720 50h140v140H720Z"/>`, ink, 8)) : ''}`,
        mid: `${pr ? '' : h ? chalk(1010, 610, 340, 260, `<path d="M20 230Q150 250 210 60M150 104L214 44 262 118"/>`, C.main, 11) : chalk(60, 1010, 230, 170, '', C.main, 11)}
          ${B(0, 0, W, H, `box-sizing:border-box;border:${f}px solid ${wood};border-image:linear-gradient(135deg,#C99459,#9C6A38 45%,#C08A50 60%,#8A5B2E) 1;box-shadow:inset 0 0 0 5px #5C3A1A,inset 0 0 60px rgba(0,0,0,.55)`)}
          ${B(f, H - f - 26, W - 2 * f, 26, 'background:linear-gradient(#D9A566,#A87440)')}${[[160, ink, 120], [310, C.main, 90], [430, C.main2, 70]].map(([x, c, w]) => B(x, H - f - 44, w, 24, `border-radius:6px;background:${c};box-shadow:0 5px 0 rgba(0,0,0,.25)`)).join('')}`,
        css: `.cv{background:${bg}} .title .in,.badge .in,.kick .in,.xt .in{filter:url(#bd-r)} .title .in{-webkit-text-stroke:.055em} .badge .in,.kick .in{font-family:WenKai,NotoSC;-webkit-text-stroke:.03em} .badge p{border-bottom:.07em solid;padding-bottom:.04em}
          .title em{position:relative;display:inline-block} .title em:last-of-type:after{content:'';position:absolute;inset:-.02em -.2em -.08em;background:${url(300, 120, `<path d='M160 6C60 2 6 26 6 62s70 52 150 52 138-20 138-56S220 8 120 14' fill='none' stroke='${C.main2.replace('#', '%23')}' stroke-width='4' stroke-linecap='round'/>`).replaceAll('%2523', '%23')} center/100% 100%}
          .shot .fr{border:12px solid #fff;box-shadow:0 14px 26px rgba(0,0,0,.45)}`,
      };
    } },
};

// ---------------- 拼成 HTML ----------------
/** 每个元素的 { x,y,w,h,k } 和样子。编辑界面靠它画选框、填面板 */
export function boxes(V, ratio) {
  const [W, H] = SIZE[ratio], pr = V.base === 'person', L = LAYS[V.skin].lay({ C: V.C, h: ratio === 'h', W, H, pr, src: V.src }), tw = V.tw?.[V.skin] || {}, P = tw.p?.[`${V.base}-${ratio}`] || {}, out = {};
  for (const it of V.items) {
    const id = it.id; if (id === 'shot' && pr) continue; const st = tw.s?.[id] || {}, d = P[id] || {}; let q, b;
    if (id === 'shot' || id === 'man') {
      q = L[id]; if (id === 'man') { const a = pr ? V.cut.w / V.cut.h : 400 / 460, k = Math.min(q.w / a, q.h); b = { x: q.x + (q.w - k * a) / 2, y: q.y + q.h - k, w: k * a, h: k }; const r = L.ring || ['#FFFFFF', 0]; q = { ...q, sc: r[0], sw: r[1] }; } else b = { x: q.x, y: q.y, w: q.w, h: q.h };
    } else {
      q = L[id] || { x: ratio === 'h' ? 700 : 80, y: 60 + (it.n || 0) * 110, w: W * 0.6, h: 130, max: 92, c: L.title.c, sc: L.title.sc || (lum(L.title.c) > 0.5 ? '#101218' : '#FFFFFF'), sw: L.title.sw || 6, font: L.title.font }; // 自己加的一行字
      const text = it.text || ' ', o = id === 'title', all = text + (it.sm && !q.sq ? ' ' + it.sm : ''), F = fit(all, { w: q.w * (q.r ? 0.98 : 1), h: q.h, max: q.max, font: q.font || (V.skin === 'mag' ? 'NotoSerifSC' : V.skin === 'note' ? 'KuaiLe' : V.skin === 'board' ? 'WenKai' : 'NotoSC'), ls: 0.004, lh: q.lh || 1.3, rows: o ? 6 : text.includes('\n') ? 6 : 1 });
      b = { x: q.al === 'c' ? q.x + (q.w - F.w) / 2 : q.x, y: q.va === 'm' ? q.y + (q.h - F.h) / 2 : q.va === 'b' ? q.y + q.h - F.h : q.y, w: F.w, h: F.h, F, text: all };
    }
    out[id] = { ...q, ...b, x: b.x + (d.dx || 0), y: b.y + (d.dy || 0), k: d.k || 1, x0: b.x, y0: b.y, c: st.c || q.c, own: !!st.c, sc: st.sc || q.sc || '#000000', sw: st.sw ?? q.sw ?? 0 };
  }
  return { L, out };
}
function textHtml(it, b, V) {
  const { F, text } = b, w = V.hl && text.includes(V.hl) ? V.hl : /[A-Za-z][A-Za-z0-9.+# -]*[A-Za-z0-9+#]|\d+[\u4e00-\u9fa5%]?/.exec(text)?.[0] || '', last = F.lines[F.lines.length - 1], E = it.id !== 'title' || b.own ? [0, 0] : w && w.length < text.length * 0.7 ? [text.indexOf(w), text.indexOf(w) + w.length] : F.lines.length > 1 ? last : [0, 0]; // 重点词：片子里标亮的词 > 英文和数字 > 最后一行
  const ch = (s) => (b.jump ? [...s].map((c) => (c === ' ' ? ' ' : `<b>${esc(c)}</b>`)).join('') : esc(s));
  return F.lines.map(([a, z], n) => { const p = Math.min(z, Math.max(a, E[0])), q = Math.max(p, Math.min(z, E[1])); let s = ch(text.slice(a, p)) + (q > p ? `<em>${ch(text.slice(p, q))}</em>` : '') + ch(text.slice(q, z)); if (it.sm && n === F.lines.length - 1) { const m = esc(it.sm); s = b.sq ? s + `<small>${m}</small>` : s.replace(m, `<small>${m}</small>`); } return `<p data-n="${n + 1}">${s}</p>`; }).join('');
}
/** 返回 { css, body, box }：编辑界面直接换这两块，不用整页重新加载 */
export function coverParts(V, ratio, { asset, whoUrl = asset }) {
  const [W, H] = SIZE[ratio], src = V.shot ? asset(V.shot) : ''; V = { ...V, src }; const { L, out } = boxes(V, ratio), k = 'k-' + V.skin, f = (n) => Math.round(n * 10) / 10; let mid = L.mid || '', o = '';
  const at = (id, b, inner, cls = '') => `<div class="it ${cls}" data-id="${id}" style="left:${f(b.x)}px;top:${f(b.y)}px;width:${f(b.w)}px;height:${f(b.h)}px;transform:scale(${b.k})${b.F ? `;--fs:${b.F.size}px;font-size:${b.F.size}px;line-height:${b.lh || 1.3}` : ''}">${inner}</div>`;
  if (!out.shot) { o = mid; mid = ''; }
  for (const it of V.items) {
    const b = out[it.id]; if (!b) continue; const r = b.r ? `transform:rotate(${b.r}deg);` : '';
    if (it.id === 'shot') { o += at('shot', b, `<div class="fr" style="${r}">${src ? `<img src="${src}">` : ''}</div>`, 'shot') + mid; mid = ''; }
    else if (it.id === 'man') { const sign = V.items.find((x) => x.id === 'badge' && x.auto)?.text.replaceAll(' ', ''), w = (b.sw / 100) * b.h, id = `mo-${V.skin}`; o += at('man', b, `${w ? `<svg width="0" height="0" style="position:absolute"><filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${f(w / 1.88)}"/><feComponentTransfer result="a"><feFuncA type="linear" slope="26" intercept="-.4"/></feComponentTransfer><feFlood flood-color="${b.sc}"/><feComposite in2="a" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></svg>` : ''}<div class="cutm"><div style="${w ? `filter:url(#${id})` : ''}">${V.base === 'person' ? `<img src="${asset(V.cut.f)}">` : V.who ? still(V.C, V.who, V.pose, sign || '看这里', whoUrl) : cat(V.C, V.pose, sign, b.flip)}</div></div>`, 'man'); }
    else o += at(it.id, b, `<div class="in" style="${r}color:${b.c};${b.sw ? `-webkit-text-stroke:${f(b.sw * 2) / 100}em ${b.sc};paint-order:stroke fill;` : ''}">${(L.wrap?.[it.id] || ((s) => s))(textHtml(it, b, V))}</div>`, L[it.id] ? it.id : 'xt');
  }
  const fam = L.title.font;
  // 每套的 CSS 只管自己那张，九张小图可以放在同一页里
  const css = `.${k}{position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;font-family:NotoSC,sans-serif}.${k} .it{position:absolute;transform-origin:0 0;pointer-events:none;white-space:nowrap}.${k} .it *{pointer-events:auto}.${k} .it .in{position:relative;width:max-content}.${k} .xt .in,.${k} .title .in{font-family:${fam},NotoSC;font-weight:${fam === 'KuaiLe' ? 400 : fam === 'WenKai' ? 500 : 900}}.${k} p{width:max-content}.${k} .title em{font-style:normal;color:${L.title.em}}.${k} small{font-size:.56em;font-weight:500;margin-left:.5em;opacity:.85}
    .${k} .badge p{line-height:1.3}.${k} .fr{width:100%;height:100%;overflow:hidden;background:${mix(V.C.main, 30, '#888')}}.${k} .fr img{width:100%;height:100%;object-fit:cover;display:block}.${k} .cutm,.${k} .cutm div,.${k} .cutm svg,.${k} .cutm img{width:100%;height:100%;display:block}
    .${k}{${L.css.replaceAll('.cv{', '&{')}}`;
  return { css, body: `<div class="${k}">${L.under || ''}${o}${mid}</div>`, box: out };
}
export const fontCss = (fontUrl) => Object.entries(FONT).map(([n, [f, w]]) => `@font-face{font-family:'${n}';src:url('${fontUrl(f)}');font-weight:${w}}`).join('');
export const BASE = '*{margin:0;padding:0;box-sizing:border-box}i{font-style:normal}';
/** 整页 HTML。V 是 coverView 算出来的；asset(文件名) 和 fontUrl(字体文件名) 返回地址 */
export function coverHtml(V, ratio, { asset, fontUrl }) {
  const [W, H] = SIZE[ratio], { css, body } = coverParts(V, ratio, { asset });
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${fontCss(fontUrl)}</style><style>${BASE}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#000}</style><style id="css">${css}</style></head><body><div id="cv">${body}</div><script>window.__timelines={main:{totalTime(){}}}</script></body></html>`;
}
/** 这套版式会用到的字体文件（导出时只拷要用的） */
export const fontsOf = (skin) => { const s = JSON.stringify(LAYS[skin].lay({ C: LAYS[skin].colors, h: true, W: 1920, H: 1080 })); return Object.entries(FONT).filter(([n]) => n === 'NotoSC' || s.includes(n)).map((x) => x[1][0]); };
