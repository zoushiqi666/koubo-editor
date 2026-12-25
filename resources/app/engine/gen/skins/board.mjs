// 黑板板书：木框黑板占满整个画面，录屏是拉下来的投影幕；字和线全是粉笔写的——字从左往右写出来，框、圈、箭头、勾一笔一笔画出来，换章节就用黑板擦擦掉重写
// 颜色：paper 黑板，ink 白粉笔，main 黄粉笔（重点），main2 粉粉笔，deep 蓝粉笔；木头是固定的材质色
const WK = `'WenKai','NotoSC',sans-serif`, W = ['#C99259', '#A06C3C', '#6F4524', '#4A2C15'];
const url = (w, h, s) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'>${s}</svg>`)}")`;
const noise = (w, h, f, o, seed, m) => url(w, h, `<filter id='a' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${f}' numOctaves='${o}' seed='${seed}' stitchTiles='stitch'/><feColorMatrix values='${m}'/></filter><rect width='${w}' height='${h}' filter='url(#a)'/>`);
/** 粉笔颗粒：一张静态的小遮罩平铺，字和线上露出细小的黑板底 */
const GRAIN = noise(240, 240, '.62 .5', 2, 7, '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 5.2 0 0 -1.12');
const chalk = `-webkit-mask:${GRAIN} 0 0/240px 240px;mask:${GRAIN} 0 0/240px 240px`;
/** 擦过的粉笔灰：大块的淡斑 + 斜着的擦痕，整屏一张静态底图 */
const DUST = url(1920, 1080, `<filter id='a' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.0016 .0042' numOctaves='5' seed='11'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 .46 0 -.2'/></filter><filter id='b' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.0009 .034' numOctaves='3' seed='3'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 .26 0 0 -.114'/></filter><g transform='rotate(-14 960 540)'><rect x='-300' y='-500' width='2520' height='2080' filter='url(#a)'/><rect x='-300' y='-500' width='2520' height='2080' filter='url(#b)'/></g>`);
const board = (C) => `radial-gradient(75% 70% at 45% 42%,rgba(255,255,255,.07),transparent 75%),radial-gradient(120% 120% at 50% 45%,transparent 55%,rgba(0,0,0,.3)),${DUST} 0 0/1920px 1080px,${C.paper}`;
const wood = (a) => `repeating-linear-gradient(${a}deg,rgba(60,30,10,.16) 0 2px,transparent 2px 9px,rgba(255,225,180,.1) 9px 11px,transparent 11px 19px)`;

// ---------- 手画的线 ----------
const rnd = (k) => { const v = Math.sin(k * 78.233 + 1.7) * 43758.5453; return v - Math.floor(v); }; // 固定的“随机”
/** 一条略抖的直线 */
const ln = (x0, y0, x1, y1, s, j = 3) => { const n = 4; let d = `M${x0} ${y0}`; for (let k = 1; k <= n; k++) { const t = k / n, m = (k - 0.5) / n, f = (q, i) => (rnd(s * 9 + i) - 0.5) * 2 * j * (q < 1 ? 1 : 0.3); d += `Q${(x0 + (x1 - x0) * m + f(m, k)).toFixed(1)} ${(y0 + (y1 - y0) * m + f(m, k + 20)).toFixed(1)} ${(x0 + (x1 - x0) * t + f(t, k + 40)).toFixed(1)} ${(y0 + (y1 - y0) * t + f(t, k + 60)).toFixed(1)}`; } return d; };
/** 四笔画成的框，角上略出头 */
const box = (x, y, w, h, s, o = 7) => [ln(x - o, y + 2, x + w + o, y - 2, s), ln(x + w, y - o, x + w - 2, y + h + o, s + 1), ln(x + w + o, y + h, x - o, y + h + 2, s + 2), ln(x, y + h + o, x + 2, y - o, s + 3)];
/** 画过头一点的圈 */
const loop = (cx, cy, rx, ry, turns = 1.12) => { let d = ''; const n = Math.round(26 * turns); for (let k = 0; k <= n; k++) { const a = -2.1 + (k / n) * turns * Math.PI * 2, g = 1 + 0.07 * (k / n) - 0.03; d += `${k ? 'L' : 'M'}${(cx + rx * g * Math.cos(a)).toFixed(1)} ${(cy + ry * g * Math.sin(a) + 2 * Math.sin(k)).toFixed(1)}`; } return d; };
const p = (d, c = 'currentColor', w = 5) => [].concat(d).map((x) => `<path pathLength="1" d="${x}" stroke="${c}" stroke-width="${w}"/>`).join('');
/** 摆在底图上的手画图案：pic 不动，draw 会由动效一笔笔画出来 */
const pic = (x, y, w, vb, s, r = 0, cls = '') => `<svg class="bd-d ${cls}" style="position:absolute;left:${x}px;top:${y}px;overflow:visible;transform:rotate(${r}deg)" width="${w}" viewBox="${vb}">${s}</svg>`;
/** 放进定义区，动效用 <use> 拿来画 */
const defs = (o) => `<svg width="0" height="0" style="position:absolute"><defs>${Object.entries(o).map(([k, s]) => `<g id="bd-${k}">${s}</g>`).join('')}</defs></svg>`;
const DCSS = `.bd-d{fill:none;stroke-linecap:round;stroke-linejoin:round;${chalk}} .bd-w path,.bd-u{stroke-dasharray:1 3} .bd-u{position:absolute}`;
const STAR = 'M50 8 L63 38 95 41 70 62 78 94 50 76 21 94 30 61 5 40 37 38Z';
const star = (x, y, w, c, r = 0, cls) => pic(x, y, w, '0 0 100 100', p(STAR, c, 7), r, cls);
const bulb = (C, x, y, w, face, cls) => pic(x, y, w, '-20 -40 344 360', p(['M112 236 C104 196 66 176 66 122 C66 72 104 38 150 38 C198 38 236 74 234 124 C232 176 196 196 188 236'], C.ink, 7) + p(['M108 246 L192 242', 'M112 266 L190 262', 'M120 286 Q150 306 180 282'], C.ink, 7) + p(['M150 0 L150 -30', 'M52 40 L30 20', 'M248 40 L272 18', 'M22 124 L-10 126', 'M278 122 L312 120'], C.main, 8)
  + (face ? p(['M118 118 q8 -12 16 0', 'M166 118 q8 -12 16 0', 'M126 146 Q150 172 174 146'], C.main, 7) : p('M126 232 L130 150 Q140 128 150 150 Q160 128 172 148 L176 232', C.main, 6)), 0, cls);
const atom = (C, x, y, w, cls) => pic(x, y, w, '0 0 200 200', [0, 60, 120].map((a, k) => `<g transform="rotate(${a} 100 100)">${p(loop(100, 100, 90, 32, 1.03), [C.deep, C.ink, C.main2][k], 5)}</g>`).join('') + p('M96 100 a5 5 0 1 0 9 0 a5 5 0 1 0 -9 0', C.main, 12), 0, cls);
const graph = (C, x, y, w, cls) => pic(x, y, w, '0 0 320 230', p(['M30 4 L28 206 L304 204', 'M18 22 L30 2 L44 22', 'M286 190 L306 204 L286 218'], C.ink, 5) + p('M44 186 C100 180 120 150 150 126 C190 94 220 96 284 24', C.main, 6) + p(['M112 200 V210', 'M172 200 V210', 'M232 200 V210'], C.ink, 5), 0, cls);
const tri = (C, x, y, w, cls) => pic(x, y, w, '0 0 260 200', p(['M20 176 L236 180 L98 20 Z'], C.ink, 5) + p(['M58 178 Q62 150 42 146'], C.main2, 5) + p(['M98 22 L96 176', 'M96 158 L114 158 L114 176'], C.deep, 4), 0, cls);
const code = (C, x, y, w, cls) => pic(x, y, w, '0 0 200 110', p(['M58 14 L14 54 L58 96', 'M142 14 L188 54 L142 96'], C.deep, 7) + p('M118 4 L84 106', C.main2, 7), 0, cls);
/** 底边的双波线 */
const UND = (c) => url(300, 26, `<g fill='none' stroke='${c}' stroke-linecap='round'><path d='M4 9 Q60 3 120 8 T296 6' stroke-width='5'/><path d='M22 19 Q90 14 160 18 T284 16' stroke-width='4'/></g>`);
const under = (c, b = 0, h = 22) => `content:'';position:absolute;left:-6px;right:-6px;bottom:${b}px;height:${h}px;background:${UND(c)} 0 0/100% 100%;clip-path:inset(0 calc(100% - var(--w,100%)) 0 0)`;
const ROUGH = 'border-radius:255px 14px 225px 16px/16px 225px 14px 255px'; // 手画边框的弯角

// ---------- 实物：木框、粉笔槽、黑板擦、讲台、投影幕 ----------
const stick = (x, y, w, c, r) => `<i style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:15px;border-radius:4px 7px 7px 4px;background:linear-gradient(rgba(255,255,255,.45),transparent 45%,rgba(0,0,0,.22)),${c};transform:rotate(${r}deg);box-shadow:0 5px 5px rgba(0,0,0,.35)"></i>`;
const ERASER = (w, h) => url(200, 100, `<rect x='4' y='4' width='192' height='46' rx='12' fill='${W[0]}'/><rect x='4' y='30' width='192' height='22' fill='${W[1]}'/><rect x='20' y='14' width='160' height='7' rx='3' fill='#fff' fill-opacity='.35'/><rect x='8' y='50' width='184' height='44' rx='6' fill='#3B3F46'/><path d='M8 62H192M8 74H192' stroke='#50555E' stroke-width='5'/><rect x='8' y='84' width='184' height='10' rx='5' fill='#E9E6DC' fill-opacity='.8'/>`) + ` 0 0/${w}px ${h}px no-repeat`;
/** 木框和粉笔槽：正片、片头、片尾同一份；flip 时实物换到另一边 */
const frame = (C, flip) => { const x = (v, w) => (flip ? 1920 - v - w : v), T = 1036; return `<div style="position:absolute;inset:0;border:26px solid;border-color:${W[0]} ${W[1]} ${W[2]} ${W[1]};border-bottom-width:44px;box-shadow:inset 0 0 0 3px ${W[3]},inset 0 14px 34px 4px rgba(0,0,0,.45)"></div>
  <div style="position:absolute;left:0;top:0;width:1920px;height:26px;background:${wood(1)}"></div><div style="position:absolute;left:0;top:26px;width:26px;height:1010px;background:${wood(91)}"></div><div style="position:absolute;right:0;top:26px;width:26px;height:1010px;background:${wood(89)}"></div>
  ${[[13, 13], [1907, 13], [13, 1022], [1907, 1022]].map(([a, b]) => `<i style="position:absolute;left:${a - 6}px;top:${b - 6}px;width:12px;height:12px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFE9B8,#9A7434)"></i>`).join('')}
  <div style="position:absolute;left:0;top:${T}px;width:1920px;height:44px;background:linear-gradient(rgba(255,235,200,.5) 0 4px,transparent 4px 60%,rgba(0,0,0,.28)),${wood(0.6)},${W[1]};box-shadow:0 -8px 16px rgba(0,0,0,.35)"></div>
  <i style="position:absolute;left:${x(96, 130)}px;top:${T - 40}px;width:130px;height:54px;background:${ERASER(130, 54).replaceAll('"', '&quot;')};filter:drop-shadow(0 5px 4px rgba(0,0,0,.35))"></i>
  ${stick(x(286, 84), T - 5, 84, C.ink, -1)}${stick(x(392, 62), T - 4, 62, C.main, 2)}${stick(x(470, 74), T - 5, 74, C.main2, -2)}${stick(x(1290, 46), T - 4, 46, C.deep, 1)}${stick(x(1352, 70), T - 5, 70, C.ink, 0)}`; };
/** 讲台：盖住小人下半身，上面放着书和苹果 */
const desk = url(420, 150, `<rect x='214' y='14' width='92' height='15' rx='3' fill='#E9695F'/><rect x='220' y='29' width='96' height='15' rx='3' fill='#5AA9D6'/><path d='M222 21H296M228 36H308' stroke='#fff' stroke-width='3' stroke-opacity='.7'/><path d='M96 44 C70 44 68 12 92 14 Q98 16 104 14 C128 12 124 44 100 44Z' fill='#E5493F'/><path d='M98 15 q0 -9 7 -13' stroke='${W[3]}' stroke-width='4' fill='none' stroke-linecap='round'/><path d='M106 8 q10 -7 16 0 q-8 6 -16 0' fill='#7CC46A'/><rect x='0' y='44' width='420' height='22' rx='6' fill='${W[0]}'/><rect x='0' y='58' width='420' height='8' fill='${W[2]}' fill-opacity='.5'/><path d='M20 66 H400 L390 150 H30Z' fill='${W[1]}'/><path d='M60 82 H360 L354 150 H66Z' fill='${W[2]}' fill-opacity='.45'/><path d='M20 66 H400 L399 76 H21Z' fill='${W[3]}' fill-opacity='.4'/>`);
/** 投影幕：顶上的卷筒、两根吊绳、白边和底杆 */
const screen = (PX, PY, PW, PH) => `<svg style="position:absolute;left:0;top:26px" width="1920" height="${PY}" fill="none" stroke="#D9D4C4" stroke-width="4"><path d="M${PX + 90} 0 V${PY - 40} M${PX + PW - 90} 0 V${PY - 40}"/></svg>
  <div style="position:absolute;left:${PX - 14}px;top:${PY - 14}px;width:${PW + 28}px;height:${PH + 30}px;background:#F6F4EC;box-shadow:0 18px 34px rgba(0,0,0,.42)"></div>
  <div style="position:absolute;left:${PX - 32}px;top:${PY - 36}px;width:${PW + 64}px;height:26px;border-radius:13px;background:linear-gradient(#FBFAF6,#C9C6BC 55%,#8E8B82);box-shadow:0 6px 10px rgba(0,0,0,.35)"></div>
  <div style="position:absolute;left:${PX - 22}px;top:${PY + PH + 10}px;width:${PW + 44}px;height:14px;border-radius:7px;background:linear-gradient(#FBFAF6,#BDBAB0 60%,#8E8B82);box-shadow:0 6px 10px rgba(0,0,0,.3)"></div>`;
/** 擦黑板的遮罩：上中下三道，宽度由 --a --b --c 定；最后一层在画面外，三道都是 0 宽时浏览器会当成没有遮罩，靠它兜住 */
const RUB = 'var(--g) var(--l)/var(--a) 34.5% no-repeat,var(--g) var(--r)/var(--b) 34.5% no-repeat,var(--g) var(--m)/var(--c) 34.5% no-repeat,var(--g) -9px 0/1px 1px no-repeat';
const slate = (C) => `background:${board(C)};border:12px solid ${W[1]};border-radius:12px;box-shadow:inset 0 0 14px rgba(0,0,0,.5),0 0 0 2px ${W[3]},0 14px 26px rgba(0,0,0,.4)`;

const ipbox = (S) => (S.side ? { l: 1520, t: 648, w: 340 } : { l: 1622, t: 758, w: 250 });
const narrow = (x) => x.PW < 1000;
/** 画面偏窄时，铺满后两边有空，底下的装饰会从旁边露出来：改放到 #over（会自动淡出），中间按画面框挖空。g 框外留多宽，r 圆角 */
const holed = (x, s, g, r) => { const a = x.PX - g, b = x.PY - g, w = x.PW + g * 2, h = x.PH + g * 2; return `<div style="position:absolute;inset:0;clip-path:path(evenodd,'M0 0H1920V1080H0Z M${a + r} ${b}H${a + w - r}A${r} ${r} 0 0 1 ${a + w} ${b + r}V${b + h - r}A${r} ${r} 0 0 1 ${a + w - r} ${b + h}H${a + r}A${r} ${r} 0 0 1 ${a} ${b + h - r}V${b + r}A${r} ${r} 0 0 1 ${a + r} ${b}Z')">${s}</div>`; };
const slim = (x) => x.PW / x.PH < 1.7;
const cardW = (x) => Math.min(1080, x.PW - (narrow(x) ? 40 : 120));
const CB = [396, 104], KB = [404, 282]; // 章节框、字卡的大小

export default {
  id: 'board', name: '黑板板书', tag: '粉笔手写',
  colors: { main: '#FFE071', main2: '#FFA3B5', deep: '#8ED6FF', ink: '#F8F5EA', paper: '#24513F' },
  ip: 'catboy', sfx: 'chalk', music: '内置',
  fonts: [['WenKai', 'LXGWWenKai-Medium.ttf', 500]],
  geo: ({ aspect, side }) => {
    let PW = side ? 1340 : 1430, PH = Math.round(PW / aspect); if (PH > 790) { PH = 790; PW = Math.round(790 * aspect); }
    const PY = Math.round((1010 - PH - 126) * 0.42) + 58;
    return { PX: Math.round((side ? 756 : 850) - PW / 2), PY, PW, PH, CAPY: PY + PH + 41 };
  },
  size: (x) => ({ cap: [Math.max(1240, x.PW - 90), x.S.captionSize * 1.24], ouh: [860, 96], cht: [350, 62, 20], chs: [330, 33, 17], kt: [380, 70, 26], trt: narrow(x) ? [(x.PW - 70) * 1.7, 110] : [x.PW - 220, 146], pa: narrow(x) ? [(cardW(x) - 70) * 1.65, 80] : [cardW(x) - 250, 132], title: [1230, 164], hl: [1200, 128], big: [1200, 176] }),

  stage: (x) => {
    const { C, PX, PY, PW, PH, S, ip } = x, R = PX + PW, sx = x.flip ? 60 : 1500;
    return {
      css: `#bg{background:${board(C)}} ${DCSS}
    #panel{border-radius:2px;box-shadow:0 0 0 2px rgba(0,0,0,.25)}`,
      under: frame(C, x.flip) + (slim(x) ? '' : screen(PX, PY, PW, PH)) + (S.side ? (ip ? '' : bulb(C, sx + 90, 690, 220, 1)) : (ip ? '' : bulb(C, 1692, 850, 130, 1)) + (PX > 100 ? star(46, 420, 48, C.main, -10) + star(54, 560, 34, C.main2, 12) : '') + atom(C, 1700, 120, 120) + star(1740, 320, 52, C.main, 12)),
      over: slim(x) ? holed(x, screen(PX, PY, PW, PH), 0, 2) : '',
    };
  },

  css: {
    // 字幕：直接写在黑板上，重点词黄粉笔加下划线；铺满时写在一小块黑板上
    captions: (x) => { const { C } = x, w = Math.max(1320, x.PW), l = Math.round(x.S.side ? (x.flip ? Math.max(500, x.PX + x.PW / 2 - w / 2) : Math.min(x.PX + x.PW / 2 - w / 2, 1440 - w)) : x.PX + x.PW / 2 - w / 2), f = Math.round(x.S.captionSize * 1.24); return `#root{font-family:${WK}} ${DCSS}
    .cg{left:${Math.max(34, l)}px;width:${w}px}
    .cg span{font-size:${f}px;font-weight:500;letter-spacing:1px;padding:0 8px 8px;-webkit-text-stroke:1.6px ${C.ink};${chalk}}
    .cg em{color:${C.main};-webkit-text-stroke-color:${C.main};margin:0 4px;padding-bottom:9px;background:${UND(C.main)} no-repeat 0 100%/100% 15px}
    .cg.fs span{-webkit-mask:none;mask:none;padding:8px 38px 12px;${slate(C)};border-width:8px;background:color-mix(in srgb,${C.paper} 94%,#000)}`; },

    side: ({ C, SX }) => `#root{font-family:${WK}} ${DCSS}
    #side-chbox{left:${SX + 2}px;top:52px;width:${CB[0]}px;height:204px;background:none;border-radius:0;box-shadow:none;overflow:visible}
    #side-chbox:after{display:none}
    .ov #side-chbox:before,.ov .kc:before{content:'';position:absolute;z-index:-1;inset:-20px -18px -14px;${slate(C)}} .ov .kc:before{inset:-14px -16px -26px}
    .ch{padding:0;color:${C.ink}} .ch>div:not(.dots){${chalk}}
    .chn{font-size:28px;font-weight:500;line-height:36px;padding-left:6px;opacity:1;letter-spacing:1px;-webkit-text-stroke:.6px} .chn i{opacity:1;color:${C.deep}}
    .cht{margin-top:12px;height:${CB[1]}px;line-height:${CB[1] - 4}px;text-align:center;font-weight:500;color:${C.main};letter-spacing:1px;-webkit-text-stroke:.03em ${C.main}}
    .bd-cb{left:0;top:48px} .bd-ca{left:8px;top:166px}
    .chs{font-size:32px;font-weight:500;line-height:44px;margin-top:8px;padding-left:56px;opacity:1;-webkit-text-stroke:.8px}
    .dots{left:auto;right:2px;top:10px;bottom:auto;gap:8px;align-items:center} .dots b,.dots b.cur{width:15px;height:15px;border-radius:50%;background:none;border:3px solid ${C.ink}99} .dots b.done{background:${C.ink};border-color:${C.ink}} .dots b.cur{background:${C.main};border-color:${C.main};transform:scale(1.25)}
    #side-kbox{left:${SX}px;top:290px;width:${KB[0]}px;height:${KB[1]}px}
    .kc{--n:${C.main2};background:none;border:0;border-radius:0;box-shadow:none;padding:0} .kc:nth-child(3n+2){--n:${C.deep}} .kc:nth-child(3n){--n:${C.main}}
    .kic{position:absolute;left:6px;top:4px;width:92px;height:92px;border-radius:0;background:none;box-shadow:none;color:${C.ink}} .kic>svg:first-child{width:46px;height:46px;stroke-width:2.2;${chalk}}
    .bd-ring{left:0;top:0;color:var(--n)} .bd-ar{left:270px;top:40px;color:var(--n)}
    .klab{left:122px;right:auto;top:26px;font-size:32px;font-weight:500;line-height:44px;letter-spacing:5px;color:var(--n);opacity:1;-webkit-text-stroke:1px;${chalk}}
    .kt{position:relative;display:inline-block;margin:102px 0 0 10px;height:98px;line-height:84px;font-weight:500;color:${C.main};-webkit-text-stroke:.03em ${C.main};${chalk}}
    .kt:after{${under('#fff', 0, 20)};background-color:var(--n);background:none;-webkit-mask:${UND('#000')} 0 0/100% 100%;mask:${UND('#000')} 0 0/100% 100%;background-color:var(--n)}
    .ks{font-size:31px;line-height:1.32;font-weight:500;margin:2px 0 0 12px;text-wrap:balance;color:${C.ink};-webkit-text-stroke:.7px;${chalk}}`,

    pops: (x) => { const { C, PW } = x, w = cardW(x), n = narrow(x); return `#root{font-family:${WK}} ${DCSS}
    .tr,.pp{border-radius:2px}
    .tr{--a:100%;--b:100%;--c:100%;--l:0% 0%;--r:100% 50%;--m:0% 100%}
    .wipe{background:${board(C)}} .wipe,.trc{--g:linear-gradient(#000,#000);-webkit-mask:${RUB};mask:${RUB}}
    .wipe:after{background:repeating-linear-gradient(-2deg,rgba(255,255,255,.16) 0 7px,transparent 7px 31px,rgba(255,255,255,.1) 31px 44px,transparent 44px 90px);opacity:var(--d,.25)}
    .tr:after{content:'';position:absolute;left:var(--x,-20%);top:var(--y,17%);width:380px;height:190px;margin:-95px 0 0 -190px;transform:rotate(var(--t,-12deg));background:${ERASER(380, 190)};filter:drop-shadow(0 14px 10px rgba(0,0,0,.45))}
    #root .tr.fs{height:930px} .tr.fs .wipe{border-bottom:14px solid ${W[1]};box-shadow:inset 0 -2px 0 ${W[3]}} /* 铺满时换章，底下留出字幕 */
    .trc{color:${C.ink}} .trc>div{${chalk}}
    .trn{position:absolute;left:${n ? 40 : 84}px;top:${n ? 46 : 64}px;width:170px;height:170px;line-height:166px;text-align:center;font-size:96px;font-weight:500;letter-spacing:-2px;opacity:1;color:${C.main2};-webkit-text-stroke:3px ${C.main2}}
    .bd-no{left:${n ? 40 : 84}px;top:${n ? 46 : 64}px;color:${C.ink}}
    .trt{position:relative;margin:60px 0 0;line-height:1.3;padding:0 14px 42px;font-weight:500;letter-spacing:4px;color:${C.main};-webkit-text-stroke:.024em ${C.main}}
    .trt:after{${under(C.ink, 4, 34)}}
    .trs{margin-top:26px;font-size:${Math.min(54, Math.floor(PW / 14))}px;line-height:1.3;border:0;border-radius:0;padding:0 20px;opacity:1;letter-spacing:2px;-webkit-text-stroke:1.2px}
    ${x.PH < 650 ? '.trn,.bd-no{left:44px;top:26px;transform:scale(.7);transform-origin:0 0}' : ''} /* 很扁的画面，编号缩小让开标题 */
    ${n ? '.trt,.trs,.pa,.pb{white-space:normal;text-align:center;text-wrap:balance} .trt,.pa{letter-spacing:1px}' : ''}
    .bd-dd{right:80px;bottom:64px;${n ? 'display:none' : ''}}
    .dim{background:color-mix(in srgb,${C.paper} 35%,#000);opacity:.72} .fs .dim{-webkit-mask:linear-gradient(#000 80%,transparent 87%);mask:linear-gradient(#000 80%,transparent 87%)}
    .pcard{width:${w}px;margin-left:-${w / 2}px;height:390px;margin-top:-170px;padding-top:6px;${slate(C)};border-width:20px;border-color:${W[0]} ${W[1]} ${W[2]} ${W[1]};border-radius:14px;overflow:visible}
    .pcard:before{content:'';position:absolute;left:50%;bottom:calc(100% + 16px);width:${Math.round(w * 0.574)}px;height:520px;margin-left:-${Math.round(w * 0.287)}px;background:${url(620, 520, `<path d='M310 0 L310 180 L14 512 M310 180 L606 512' fill='none' stroke='#D8C7A0' stroke-width='9' stroke-linejoin='round'/><path d='M310 0 L310 180 L14 512 M310 180 L606 512' fill='none' stroke='#8C7446' stroke-width='9' stroke-dasharray='4 11' stroke-opacity='.7'/>`)} 0 0/100% 100%}
    .pa{position:relative;line-height:1.25;padding:0 10px 36px;font-weight:500;color:${C.main};-webkit-text-stroke:.026em ${C.main};letter-spacing:2px;${chalk}} .pa:after{${under(C.main2, 0, 32)}}
    .pb{font-size:${n ? 27 : 50}px;line-height:1.3;font-weight:500;margin-top:22px;-webkit-text-stroke:1.2px;${chalk}}
    .bd-pp{left:0;top:0;width:100%;height:100%;${n ? 'display:none' : ''}}`; },

    // 小人站在讲台后面
    ip: ({ C, S }) => { const b = ipbox(S), h = Math.round(b.w * 1.15), k = b.w * 1.14; return `#root{font-family:${WK}}
    #ip-wrap{left:${b.l}px;top:${b.t}px;width:${b.w}px;height:${h}px} #ip-wrap svg{width:100%;height:100%} #ip-sign rect{fill:${C.paper}}
    #ip-wrap:after{content:'';position:absolute;left:${(b.w - k) / 2}px;top:${1080 - b.t - k * 0.357 + 4}px;width:${k}px;height:${k * 0.357}px;background:${desk} 0 0/100% 100%}
    .bub{right:${1920 - b.l - b.w * 0.86}px;top:${b.t - 70}px;transform-origin:70% 120%}
    .bub span{min-width:170px;text-align:center;font-size:35px;font-weight:500;line-height:1.2;-webkit-text-stroke:1px;color:${C.ink};background:color-mix(in srgb,${C.paper} 88%,#000);padding:11px 28px 13px;border:5px solid ${C.ink};${ROUGH};box-shadow:none}
    .bub:after{right:78px;bottom:-9px;width:20px;height:20px;background:color-mix(in srgb,${C.paper} 88%,#000);border-width:5px;border-color:${C.ink}}`; },

    intro: ({ C }) => `#root{font-family:${WK}} ${DCSS}
    #in-bg{background:${board(C)}} #in-bg:after{display:none}
    #in-tag{left:92px;top:74px;color:${C.ink};font-size:38px;font-weight:500;line-height:48px;letter-spacing:3px;padding:6px 30px 8px;border:4px solid ${C.ink};${ROUGH};-webkit-text-stroke:.8px;${chalk}}
    #in-q{left:190px;width:auto;top:262px;color:${C.deep};font-size:54px;font-weight:500;letter-spacing:4px;-webkit-text-stroke:1.2px;${chalk}} #in-q:empty{display:none}
    .hl{left:60px;width:1360px;top:376px;height:260px} .hl span{position:relative;color:${C.ink};font-weight:500;letter-spacing:3px;text-shadow:none;padding:0 10px 40px;-webkit-text-stroke:.024em ${C.ink};${chalk}} .hl em{color:${C.main};-webkit-text-stroke-color:${C.main}} .hl.big span{color:${C.main};-webkit-text-stroke-color:${C.main}}
    .hl span:after{${under(C.main2, 2, 32)}}
    #in-title{left:60px;width:1360px;top:176px;height:640px;justify-content:center;color:${C.ink}} #in-title>div:not(.c){${chalk}}
    #in-title .a{font-size:52px;font-weight:500;letter-spacing:4px;opacity:1;color:${C.deep};-webkit-text-stroke:1.2px}
    #in-title .b{position:relative;margin-top:22px;line-height:1.3;padding:0 12px 50px;font-weight:500;letter-spacing:3px;color:${C.main};-webkit-text-stroke:.024em ${C.main}} #in-title .b:after{${under(C.ink, 6, 38)}}
    #in-title .c{gap:34px;margin-top:44px} #in-title .c i{font-size:44px;font-weight:500;line-height:1.3;background:none;color:${C.ink};border:5px solid ${C.main2};${ROUGH};padding:8px 32px 10px;-webkit-text-stroke:1px;${chalk}} #in-title .c i:nth-child(3n+2){border-color:${C.deep}} #in-title .c i:nth-child(3n){border-color:${C.main}}
    #in-title .d{margin-top:40px;font-size:38px;opacity:1;letter-spacing:4px;-webkit-text-stroke:.8px}
    #in-wipe{background:none} #in-wipe:before{content:'';position:absolute;inset:0;clip-path:inset(26px 26px 44px);background:${board(C)}}
    .bd-er{position:absolute;left:0;top:0;width:330px;height:165px;margin:-82px 0 0 -165px;background:${ERASER(330, 165)};filter:drop-shadow(0 14px 10px rgba(0,0,0,.45));transform:translate(-400px,300px)}`,

    outro: ({ C }) => `#root{font-family:${WK}} ${DCSS}
    #ou-bg{background:${board(C)}}
    #ou-h{left:124px;top:66px;font-weight:500;line-height:1.25;padding:0 10px 34px;letter-spacing:4px;color:${C.main};-webkit-text-stroke:.03em ${C.main};white-space:nowrap;${chalk}} #ou-h:after{${under(C.main2, 0, 32)}}
    #ou-list{left:120px;top:236px;width:1270px;height:600px;gap:0;justify-content:space-evenly}
    .row{position:relative;width:1270px;background:none;border-radius:0;box-shadow:none;padding:0 20px 0 116px;gap:0;min-height:120px}
    .row+.row:before{content:'';position:absolute;left:0;right:0;top:-8px;height:4px;background:repeating-linear-gradient(90deg,${C.ink}55 0 16px,transparent 16px 34px);border-radius:2px}
    .bd-ck{left:6px;top:50%;margin-top:-44px}
    .ric{order:9;margin-left:auto;width:84px;height:84px;border-radius:0;background:none;color:${C.deep};${chalk}} .ric svg{width:62px;height:62px;stroke-width:1.9} .row:nth-child(even) .ric{color:${C.main2}}
    .ra{font-size:58px;font-weight:500;line-height:1.25;color:${C.ink};-webkit-text-stroke:1.8px;white-space:nowrap;${chalk}} .rb{font-size:36px;line-height:1.3;color:${C.ink};margin-top:0;-webkit-text-stroke:.6px;${chalk}} .rb:empty{display:none}
    #ou-task{left:124px;top:876px;border-radius:0;background:none;color:${C.ink};font-size:46px;font-weight:500;line-height:1.3;letter-spacing:1px;padding:13px 40px 16px;border:5px solid ${C.deep};${ROUGH};-webkit-text-stroke:1.2px;white-space:nowrap;${chalk}}
    #ou-end{left:1440px;width:430px;top:300px;text-align:center;word-break:keep-all;overflow-wrap:anywhere;font-size:58px;font-weight:500;line-height:1.4;letter-spacing:1px;color:${C.main2};-webkit-text-stroke:2px ${C.main2};${chalk}}`,
  },

  html: {
    captions: () => '',
    side: ({ C }) => defs({
      cb: p(box(4, 6, CB[0] - 8, CB[1] - 12, 5), C.ink, 5), ca: p(['M4 2 Q2 22 34 20', 'M22 8 L37 20 L24 33'], C.main2, 5),
      ring: p(loop(46, 46, 42, 42, 1.14), 'currentColor', 5), ar: p(['M2 14 C44 -8 92 8 84 60', 'M68 42 L84 64 L98 40'], 'currentColor', 5),
    }),
    pops: (x) => { const { C } = x, w = cardW(x) - 40; return defs({
      no: p(loop(85, 85, 82, 80, 1.16), C.ink, 6),
      dd: p([ln(8, 40, 160, 34, 3), ln(56, 68, 160, 64, 4)], C.deep, 6) + p(STAR.replace(/(\d+) (\d+)/g, (_, a, b) => `${+a + 190} ${b}`), C.main2, 6),
      pp: p(['M34 62 L70 84', 'M22 110 L62 114', 'M36 160 L72 146'], C.deep, 8) + p([`M${w - 34} 62 L${w - 70} 84`, `M${w - 22} 110 L${w - 62} 114`, `M${w - 36} 160 L${w - 72} 146`], C.deep, 8),
    }); },
    intro: ({ C, ip, S }) => frame(C) + atom(C, 1560, 96, 230, 'bd-w') + code(C, 1240, 92, 170, 'bd-w') + graph(C, 110, 776, 290, 'bd-w') + tri(C, 1150, 812, 230, 'bd-w') + star(1470, 420, 74, C.main, -12, 'bd-w') + star(1800, 380, 56, C.main2, 14, 'bd-w') + (ip ? '' : bulb(C, 1540, 640, 250, 1, 'bd-w'))
      + pic(76, 352, 1330, '0 0 1330 300', p(['M96 6 L10 6 L10 96', 'M1234 294 L1320 294 L1320 204'], C.main, 9), 0, 'bd-w bd-qt'),
    outro: ({ C, ip }) => frame(C) + defs({ ck: p(box(8, 12, 66, 66, 8, 4), C.ink, 6), tk: p('M20 42 L42 68 L92 2', C.main, 13) }) + atom(C, 1210, 66, 140, 'bd-w') + star(1480, 180, 66, C.main, -12, 'bd-w') + star(1770, 170, 50, C.deep, 10, 'bd-w') + (ip ? '' : bulb(C, 1540, 640, 250, 1, 'bd-w')),
  },

  motion: {
    // 字幕：从左往右飞快写出来，下划线随后划上
    cap: (tl, el, s) => {
      tl.set(el, { opacity: 1 }, s);
      tl.fromTo(el, { clipPath: 'inset(-20% 62% -20% 0%)' }, { clipPath: 'inset(-20% 0% -20% 0%)', duration: 0.2, ease: 'power1.out' }, s);
      if (document.querySelector(el + ' em')) tl.fromTo(el + ' em', { backgroundSize: '0% 15px' }, { backgroundSize: '100% 15px', duration: 0.22, stagger: 0.08, ease: 'power1.inOut' }, s + 0.16);
    },
    // 章节：先写第几章，画框，框里写标题，箭头指着写副题
    ch: (tl, el, s) => {
      const e = document.querySelector(el), has = e.querySelector('.chs').textContent.trim();
      e.insertAdjacentHTML('beforeend', '<svg class="bd-d bd-u bd-cb" width="396" height="104"><use href="#bd-cb"/></svg>' + (has ? '<svg class="bd-d bd-u bd-ca" width="42" height="40"><use href="#bd-ca"/></svg>' : ''));
      const write = (q, t, d) => tl.fromTo(el + ' ' + q, { clipPath: 'inset(-10% 100% -10% 0%)' }, { clipPath: 'inset(-10% -3% -10% 0%)', duration: d, ease: 'none' }, t);
      tl.set(el, { opacity: 1, y: 0 }, s);
      write('.chn', s, 0.25);
      tl.fromTo(el + ' .bd-cb', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power1.inOut' }, s + 0.15);
      write('.cht', s + 0.4, 0.4);
      if (has) tl.fromTo(el + ' .bd-ca', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.2, ease: 'none' }, s + 0.78);
      write('.chs', s + 0.88, 0.32);
    },
    // 字卡：图标画圈，箭头从“关键词”甩到标题，标题写出来再划两道
    card: (tl, el, s) => {
      const k = document.querySelector(el);
      k.querySelector('.kic').insertAdjacentHTML('beforeend', '<svg class="bd-d bd-u bd-ring" width="92" height="92"><use href="#bd-ring"/></svg>');
      k.insertAdjacentHTML('beforeend', '<svg class="bd-d bd-u bd-ar" width="100" height="66"><use href="#bd-ar"/></svg>');
      const write = (q, t, d) => tl.fromTo(el + ' ' + q, { clipPath: 'inset(-10% 100% -10% -4%)' }, { clipPath: 'inset(-10% -4% -10% -4%)', duration: d, ease: 'none' }, t);
      tl.set(el, { opacity: 1, y: 0 }, s);
      tl.fromTo(el + ' .kic>svg:first-child', { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.18, ease: 'power2.out' }, s);
      tl.fromTo(el + ' .bd-ring', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.34, ease: 'power1.inOut' }, s + 0.06);
      write('.klab', s + 0.2, 0.2);
      tl.fromTo(el + ' .bd-ar', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.22, ease: 'power1.in' }, s + 0.36);
      write('.kt', s + 0.46, 0.34);
      tl.fromTo(el + ' .kt', { '--w': '0%' }, { '--w': '100%', duration: 0.24, ease: 'power1.inOut' }, s + 0.8);
      if (k.querySelector('.ks')) write('.ks', s + 0.92, 0.34);
    },
    // 转场：黑板擦来回三下把画面擦成空黑板，写编号、标题、划线、副题；再来回三下擦掉，露出画面
    trans: (tl, el, s) => {
      const c = el + ' .trc', e = document.querySelector(c), sub = e.querySelector('.trs').textContent.trim();
      e.insertAdjacentHTML('beforeend', '<svg class="bd-d bd-u bd-no" width="170" height="170"><use href="#bd-no"/></svg><svg class="bd-d bd-u bd-dd" width="300" height="100"><use href="#bd-dd"/></svg>');
      const draw = (q, t, d) => tl.fromTo(c + ' ' + q, { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: d, ease: 'power1.inOut' }, t);
      const write = (q, t, d) => tl.fromTo(c + ' ' + q, { clipPath: 'inset(-10% 100% -10% 0%)' }, { clipPath: 'inset(-10% -2% -10% 0%)', duration: d, ease: 'none' }, t);
      const rub = (t, d, a, b, immediateRender) => ['--a', '--b', '--c'].forEach((v, k) => { // 擦三道：左到右、右到左、左到右
        tl.fromTo(el, { [v]: a }, { [v]: b, duration: d, ease: 'sine.inOut', immediateRender }, t + k * d);
        tl.fromTo(el, { '--x': k % 2 ? '104%' : '-4%' }, { '--x': k % 2 ? '-4%' : '104%', duration: d, ease: 'sine.inOut', immediateRender }, t + k * d);
        tl.fromTo(el, { '--y': 17 + k * 33 + '%', '--t': k % 2 ? '10deg' : '-12deg' }, { '--y': 17 + Math.min(2, k + 0.5) * 33 + '%', '--t': k % 2 ? '6deg' : '-8deg', duration: d, ease: 'power3.in', immediateRender }, t + k * d);
      });
      tl.set(el, { '--a': '0%', '--b': '0%', '--c': '0%', '--l': '0% 0%', '--r': '100% 50%', '--m': '0% 100%' }, s);
      rub(s, 0.16, '0%', '100%', false);
      tl.set(el, { '--x': '-60%' }, s + 0.49);
      tl.fromTo(el, { '--d': 1 }, { '--d': 0.25, duration: 0.6, ease: 'power1.out' }, s + 0.42);
      draw('.bd-no', s + 0.42, 0.28); write('.trn', s + 0.46, 0.16);
      write('.trt', s + 0.56, 0.42);
      tl.fromTo(c + ' .trt', { '--w': '0%' }, { '--w': '100%', duration: 0.24, ease: 'power1.inOut' }, s + 0.98);
      if (sub) write('.trs', s + 1.1, 0.3);
      draw('.bd-dd', s + 1.25, 0.35);
      tl.set(el, { '--l': '100% 0%', '--r': '0% 50%', '--m': '100% 100%' }, s + 2.26); // 反过来收，擦过的地方露出画面
      rub(s + 2.26, 0.19, '100%', '0%', false);
      tl.set(el, { '--x': '-60%' }, s + 2.83);
    },
    // 金句：一块挂着绳子的小黑板从上面掉下来晃两下，字写上去，划重点
    pop: (tl, el, s) => {
      const c = el + ' .pcard', e = document.querySelector(c);
      e.insertAdjacentHTML('beforeend', '<svg class="bd-d bd-u bd-pp"><use href="#bd-pp"/></svg>');
      const write = (q, t, d) => tl.fromTo(el + ' ' + q, { clipPath: 'inset(-10% 100% -10% -2%)' }, { clipPath: 'inset(-10% -2% -10% -2%)', duration: d, ease: 'none' }, t);
      tl.fromTo(el + ' .dim', { opacity: 0 }, { opacity: 0.72, duration: 0.22 }, s);
      tl.fromTo(c, { y: -1000 }, { y: 0, duration: 0.42, ease: 'back.out(1.25)' }, s);
      tl.fromTo(c, { rotation: -9, transformOrigin: '50% -420px' }, { rotation: 0, duration: 1.7, ease: 'elastic.out(1.1,0.36)' }, s + 0.12);
      write('.pa', s + 0.34, 0.42);
      tl.fromTo(el + ' .pa', { '--w': '0%' }, { '--w': '100%', duration: 0.26, ease: 'power1.inOut' }, s + 0.78);
      write('.pb', s + 0.9, 0.34);
      tl.fromTo(el + ' .bd-pp', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.22, ease: 'power2.out' }, s + 1.05);
    },
    bub: (tl, el, s) => {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.08 }, s);
      tl.fromTo(el, { scale: 0.7, rotation: -5 }, { scale: 1, rotation: 0, y: 0, duration: 0.32, ease: 'back.out(1.8)' }, s);
      tl.fromTo(el + ' span', { clipPath: 'inset(-10% 70% -10% -5%)' }, { clipPath: 'inset(-10% -5% -10% -5%)', duration: 0.24, ease: 'none' }, s);
    },
    // 片头钩子：旁边的小图先画出来，这句话跟着声音写上黑板，再划重点
    hook: (tl, el, s, e, big) => {
      if (el === '#hk-0') { tl.fromTo('.bd-w:not(.bd-qt) path', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.5, stagger: 0.05, ease: 'power1.inOut' }, 0.05); tl.fromTo('.bd-qt path', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.35, ease: 'power1.inOut' }, s); }
      const d = Math.min(big ? 0.7 : 0.55, (e - s) * 0.5);
      tl.set(el, { opacity: 1, y: 0 }, s);
      tl.fromTo(el + ' span', { clipPath: 'inset(-10% 100% -10% -2%)' }, { clipPath: 'inset(-10% -2% -10% -2%)', duration: d, ease: 'none' }, s);
      tl.fromTo(el + ' span', { '--w': '0%' }, { '--w': '100%', duration: 0.26, ease: 'power1.inOut' }, s + d);
    },
    // 片头标题：黑板写标题，标签一个个写上；最后黑板擦把整块黑板擦干净
    title: (tl, s, end) => {
      const write = (q, t, d) => tl.fromTo(q, { clipPath: 'inset(-10% 100% -10% -2%)' }, { clipPath: 'inset(-10% -2% -10% -2%)', duration: d, ease: 'none' }, t);
      if (document.querySelector('.hl')) tl.to('.bd-qt', { opacity: 0, duration: 0.15 }, Math.max(0, s - 0.15)); else { tl.set('.bd-qt', { opacity: 0 }, 0); tl.fromTo('.bd-w:not(.bd-qt) path', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.5, stagger: 0.05, ease: 'power1.inOut' }, 0.05); }
      write('#in-title .a', s + 0.02, 0.3);
      write('#in-title .b', s + 0.26, 0.62);
      tl.fromTo('#in-title .b', { '--w': '0%' }, { '--w': '100%', duration: 0.3, ease: 'power1.inOut' }, s + 0.9);
      document.querySelectorAll('#in-title .c i').forEach((x, k) => write(x, s + 1.12 + k * 0.2, 0.22));
      write('#in-title .d', s + 1.6, 0.3);
      document.getElementById('in-wipe').insertAdjacentHTML('afterend', '<div class="bd-er"></div>');
      const X = [-200, 2120, -200, 2120], Y = [200, 200, 540, 860], P = (a, b, c) => 'polygon(0% 0%,' + a + '% 0%,' + a + '% 36%,100% 36%,100% 68%,' + (c ? c + '% 68%,' + c + '% 100%,0% 100%,0% 68%,' : '') + (100 - b) + '% 68%,' + (100 - b) + '% 36%,0% 36%)';
      const t = end - 0.62, Q = [[0, 0, 0], [100, 0, 0], [100, 100, 0], [100, 100, 100]];
      tl.set('#in-wipe', { clipPath: 'inset(0% 100% 0% 0%)' }, 0);
      for (let k = 0; k < 3; k++) {
        tl.fromTo('#in-wipe', { clipPath: P(...Q[k]) }, { clipPath: P(...Q[k + 1]), duration: 0.2, ease: 'sine.inOut', immediateRender: false }, t + k * 0.2);
        tl.fromTo('.bd-er', { x: X[k % 2], y: [200, 540, 880][k], rotation: k % 2 ? 10 : -12 }, { x: X[k % 2 + 1 > 1 ? 0 : 1], duration: 0.2, ease: 'sine.inOut', immediateRender: false }, t + k * 0.2);
      }
      tl.set('.bd-er', { x: -600 }, 0);
    },
    // 片尾：老师列清单——画方框、写要点，写完一条打一个勾
    outro: (tl, n) => {
      const write = (q, t, d) => tl.fromTo(q, { clipPath: 'inset(-10% 100% -10% -2%)' }, { clipPath: 'inset(-10% -2% -10% -2%)', duration: d, ease: 'none' }, t);
      tl.fromTo('.bd-w path', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.5, stagger: 0.05, ease: 'power1.inOut' }, 0.3);
      write('#ou-h', 0.3, 0.4);
      tl.fromTo('#ou-h', { '--w': '0%' }, { '--w': '100%', duration: 0.24, ease: 'power1.inOut' }, 0.68);
      for (let k = 0; k < n; k++) {
        const r = '#ou-r' + k, t = 0.9 + k * 0.78;
        document.querySelector(r).insertAdjacentHTML('beforeend', '<svg class="bd-d bd-u bd-ck" width="100" height="88"><use class="ck" href="#bd-ck"/><use class="tk" href="#bd-tk"/></svg>');
        tl.set(r, { opacity: 1 }, t);
        tl.fromTo(r + ' .ck', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.2, ease: 'none' }, t);
        write(r + ' .ra', t + 0.1, 0.32); write(r + ' .rb', t + 0.36, 0.26);
        tl.fromTo(r + ' .ric', { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.24, ease: 'back.out(1.8)' }, t + 0.4);
        tl.fromTo(r + ' .tk', { strokeDashoffset: 1.03 }, { strokeDashoffset: 0, duration: 0.2, ease: 'power1.in' }, t + 0.62);
      }
      tl.set('#ou-task', { opacity: 1 }, 4.3); write('#ou-task', 4.3, 0.5);
      tl.set('#ou-end', { opacity: 1 }, 5.0); write('#ou-end', 5.0, 0.5);
    },
  },
};
