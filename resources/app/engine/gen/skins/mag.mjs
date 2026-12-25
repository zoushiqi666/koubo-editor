// 杂志纸感：米白纸底、思源宋体、朱红点睛。版面靠细线、编号和“远山”线描组织，不用色块盒子
const SERIF = `'NotoSerifSC','NotoSC',serif`, L = 56, R = 1864, COL = 1470; // 左右页边、侧栏起点（字卡在右时）
// 极淡的纸纹（颗粒 + 横向纤维），平铺小图，只画一次
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='320' height='320'><filter id='a'><feTurbulence type='fractalNoise' baseFrequency='.5 .8' numOctaves='2' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .35 0 0 0 0 .25 0 0 0 0 .12 0.24 .24 0 0 -.2'/></filter><rect width='320' height='320' filter='url(#a)'/></svg>`)}")`;
const paper = (C) => `background:${GRAIN},${C.paper}`;
/** 远山线描：n 条等高线由远到近，每条用底色填实，挡住后面的 */
const hills = (w, h, n, line, fill, peaks) => {
  let o = '';
  for (let k = 0; k < n; k++) {
    const q = k / (n - 1), base = h * (0.42 + 0.56 * q), pt = [];
    for (let i = 0; i <= 90; i++) {
      const u = i / 90, y = peaks.reduce((s, [c, a, r], j) => s + a * Math.exp(-(((u - c - (j % 2 ? -0.05 : 0.06) * q) / r) ** 2)), 0) * (1 - q * 0.8) + 0.012 * Math.sin(u * 23 + k * 0.9);
      pt.push(`${(u * w).toFixed(1)} ${(base - y * h).toFixed(1)}`);
    }
    o += `<path d="M${pt.join('L')}L${w} ${h}L0 ${h}Z" fill="${fill}"/><path d="M${pt.join('L')}" fill="none" stroke="${line}" stroke-width="${(1.2 + q * 1.4).toFixed(2)}"/>`;
  }
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;left:0;bottom:0">${o}</svg>`;
};
const WIDE = [[0.1, 0.16, 0.07], [0.3, 0.26, 0.1], [0.52, 0.14, 0.08], [0.88, 0.36, 0.09]], TALL = [[0.3, 0.34, 0.2], [0.78, 0.2, 0.17]];
// 封面和封底右侧的朱红竖幅
const strip = (C, inner) => `<div id="mg-strip" style="position:absolute;left:${COL}px;top:0;width:${1920 - COL}px;height:1080px;background:${C.main};overflow:hidden">${inner}</div>`;
const sun = (x, y, r, c) => `<i style="position:absolute;left:${x - r}px;top:${y - r}px;width:${r * 2}px;height:${r * 2}px;border-radius:50%;background:${c}"></i>`;
const head = (C, r = R) => `<i style="position:absolute;left:${L}px;top:36px;width:${r - L}px;height:10px;border-top:4px solid ${C.ink};border-bottom:1px solid ${C.ink}"></i>`; // 刊头双线

const left = (x) => x.flip && x.S.side, col = (x) => (left(x) ? L : COL), over = (x) => x.layout === 'auto' || x.layout === 'full'; // 字卡在左吗、侧栏从哪开始、录屏会不会铺满
const scene = (C, x) => `<div id="mg-hill" style="position:absolute;left:${x}px;top:720px;width:394px;height:322px;overflow:hidden">${sun(296, 74, 34, C.main)}${hills(394, 322, 15, C.ink + 'B0', C.paper, TALL)}</div>`; // 侧栏下面的远山

export default {
  id: 'mag', name: '杂志纸感', tag: '米白纸、宋体、朱红',
  colors: { main: '#C8321F', main2: '#E0503A', deep: '#8E1F12', ink: '#1F1B16', paper: '#F4EEE2' },
  ip: 'none', sfx: 'paper', music: 'calm',
  fonts: [['NotoSerifSC', 'NotoSerifSC-VF.ttf', '200 900']],
  geo: ({ aspect, side }) => {
    const W = side ? 1360 : R - L, PH = Math.min(850, Math.round(W / aspect)), PW = Math.min(W, Math.round(PH * aspect));
    const PY = 66 + Math.max(0, Math.round((765 - PH) / 2)); // 很宽的画面往下放一点
    return { PX: L + Math.round((W - PW) / 2), PY, PW, PH, CAPY: Math.min(PY + PH + 56, 944) };
  },
  size: ({ S, PW, flip }) => ({ cap: [(S.side ? (flip ? 1330 : 1376) : PW) - 50, S.captionSize * 1.2], ouh: [1330, 104], cht: [386, 52], chs: [386, 30], kt: [386, 58, 28], trt: [980, 124], pa: [960, 128], title: [1300, 150], hl: [1500, 150], big: [1500, 200] }),
  stage: (x) => { const { C, S } = x; return {
    css: `#bg{${paper(C)}} #panel{border-radius:0;box-shadow:0 0 0 2px ${C.ink}}`,
    under: x.layout === 'full' ? '' : `${head(C)}<i style="position:absolute;left:${L}px;top:1042px;width:${R - L}px;height:1px;background:${C.ink}"></i><i style="position:absolute;left:${left(x) ? 504 : L}px;top:1036px;width:72px;height:7px;background:${C.main}"></i>`
      + (S.side ? `<i style="position:absolute;left:${left(x) ? 476 : COL - 27}px;top:66px;width:1px;height:976px;background:${C.ink}66"></i>${x.layout === 'right' ? '' : scene(C, col(x))}` : ''), // 远山放在画框下面，录屏铺满时自然盖住；右侧布局还在侧栏层里，和老版一样
  }; },
  css: {
    captions: ({ C, S }) => `#root{font-family:${SERIF}}
    .cg{justify-content:flex-start;gap:24px}
    .cg:before{content:'';flex:none;width:12px;height:${Math.round(S.captionSize * 1.05)}px;background:${C.main}}
    .cg span{font-size:${Math.round(S.captionSize * 1.2)}px;font-weight:900;letter-spacing:1.5px}
    .cg.fs{justify-content:center;gap:0} .cg.fs:before{display:none}
    .cg.fs span{line-height:1.3;padding:6px 36px 10px 34px;background:${C.paper};border-left:12px solid ${C.main};border-radius:0;box-shadow:0 0 0 2px ${C.ink},0 6px 18px ${C.ink}66}`,
    side: (x) => { const { C, chapters } = x, X = col(x); return `#root{font-family:${SERIF}}
    #side-chbox{left:${X}px;top:66px;width:394px;height:312px;border-radius:0;background:none;box-shadow:none;overflow:visible}
    #side-chbox:after{display:none}
    .ch{padding:0;color:${C.ink}}
    .ch:before{position:absolute;left:-6px;top:-14px;font-size:168px;line-height:168px;font-weight:900;letter-spacing:-6px;color:${C.main};clip-path:inset(0 0 calc(100% - var(--k,1)*100%) 0)}
    ${Array.from({ length: chapters }, (_, n) => `#ch-${n}:before{content:'${String(n + 1).padStart(2, '0')}'}`).join('')}
    .chn{position:absolute;right:0;top:12px;font-size:24px;line-height:36px;font-weight:700;letter-spacing:2px;opacity:1;text-align:right}
    .chn i{display:block;opacity:.7;font-weight:500}
    .cht{position:absolute;left:0;top:158px;margin:0;line-height:72px}
    .chs{position:absolute;left:0;top:232px;margin:0;line-height:42px;opacity:.78;font-weight:600}
    .dots{left:0;right:0;bottom:0;gap:5px;align-items:flex-end;height:6px}
    .dots b,.dots b.cur{flex:1;width:auto;height:2px;border-radius:0;background:${C.ink}40}
    .dots b.done{background:${C.ink}} .dots b.cur{height:6px;background:${C.main}}
    #side-kbox{left:${X}px;top:${over(x) ? 432 : 414}px;width:394px;height:250px}
    .kc{border-radius:0;background:none;box-shadow:none;border:0;padding:0}
    .kic{width:60px;height:60px;border-radius:0;box-shadow:none;color:${C.paper}} .kic svg{width:36px;height:36px}
    .klab{left:80px;right:auto;top:0;line-height:60px;font-size:24px;color:${C.main};letter-spacing:6px;opacity:1}
    .kt{margin-top:18px;line-height:76px}
    .ks{margin-top:8px;font-size:30px;line-height:44px;color:${C.ink};opacity:.8;font-weight:600}
    .ov #side-chbox:before,.ov .kc:before{content:'';position:absolute;inset:-22px -26px -10px;${paper(C)};box-shadow:0 0 0 2px ${C.ink},0 10px 26px ${C.ink}59}
    .ov .kc:before{bottom:-14px;clip-path:inset(-40px calc(100% - var(--b,1)*(100% + 40px)) -40px -40px)}
    #root:has(#side-chbox[style*="opacity: 0"]) #mg-hill{visibility:hidden}`; },
    pops: (x) => { const { C, PW, CAPY, S } = x, y = CAPY - 20, F = left(x), cx = !S.side ? 1920 : F ? 476 : COL - 27, w = Math.min(1160, PW - 80); return `#root{font-family:${SERIF}}
    .tr{left:0;top:0;width:1920px;height:1080px;border-radius:0;clip-path:polygon(${F ? `0 0,1920px 0,1920px ${y}px,${cx}px ${y}px,${cx}px 1080px,0 1080px` : `0 0,1920px 0,1920px 1080px,${cx}px 1080px,${cx}px ${y}px,0 ${y}px`})}
    .wipe{background:linear-gradient(${C.ink},${C.ink}) ${F ? cx : 0}px ${y - 2}px/${F ? 1920 - cx : cx}px 2px no-repeat,linear-gradient(${C.ink},${C.ink}) ${F ? L : cx}px 1042px/${F ? cx - L : Math.max(0, R - cx)}px 1px no-repeat,${GRAIN},${C.paper}}
    .wipe{box-shadow:0 0 60px ${C.ink}66}
    .wipe:before{content:'';position:absolute;left:${L}px;top:36px;width:${R - L}px;height:10px;border-top:4px solid ${C.ink};border-bottom:1px solid ${C.ink}}
    .wipe:after{inset:0 auto 0 0;width:16px;height:${F ? 1080 : y}px;background:${C.main}}
    .trc{display:block;color:${C.ink}}
    .trc:before{content:'';position:absolute;left:800px;top:120px;width:1px;height:${y - 200}px;background:${C.ink};transform-origin:0 0;transform:scaleY(var(--k,1))}
    .trc:after{content:'';position:absolute;left:868px;top:${Math.round(y / 2) + 50}px;width:996px;height:2px;background:${C.ink};transform-origin:0 0;transform:scaleX(var(--k,1))}
    .trn{position:absolute;left:0;width:800px;top:0;height:${y}px;line-height:${y - 30}px;text-align:center;font-size:600px;letter-spacing:-26px;color:${C.main};opacity:1}
    .trt{position:absolute;left:868px;bottom:${1080 - Math.round(y / 2) - 26}px;margin:0;line-height:1.25;letter-spacing:2px}
    .trs{position:absolute;left:868px;top:${Math.round(y / 2) + 78}px;margin:0;padding:0;border:0;border-radius:0;opacity:1;font-weight:600;font-size:42px;letter-spacing:3px}
    .pp{border-radius:0} .dim{background:${C.ink}99}
    #root .tr.fs{height:930px;clip-path:none} .tr.fs .wipe{background:linear-gradient(${C.ink},${C.ink}) 0 928px/1920px 2px no-repeat,${GRAIN},${C.paper}} .tr.fs .wipe:after{height:1080px}
    .tr.fs .trc:before{top:120px;height:700px} .tr.fs .trc:after{top:515px} .tr.fs .trn{height:930px;line-height:900px} .tr.fs .trt{bottom:439px} .tr.fs .trs{top:543px} /* 铺满时换章，底下留出字幕 */
    .pp.fs .dim{background:linear-gradient(${C.ink}a6 76%,${C.ink}1a 89%)}
    .pcard{width:${w}px;margin-left:-${w / 2}px;height:460px;margin-top:-230px;border-radius:0;border:0;${paper(C)};box-shadow:0 20px 50px ${C.ink}59;align-items:flex-start;justify-content:flex-start;padding:0 0 0 100px}
    .pcard:before{content:'“';position:absolute;left:-52px;top:20px;font-size:300px;line-height:300px;font-weight:900;color:${C.main}}
    .pcard:after{content:'';position:absolute;inset:18px;border-top:4px solid ${C.ink};border-bottom:1px solid ${C.ink}}
    .pa{color:${C.ink};letter-spacing:0;margin-top:178px;height:134px;line-height:134px} .pb{margin-top:14px;font-weight:600}`; },
    ip: ({ C }) => `#root{font-family:${SERIF}}
    #ip-wrap{left:1577px;top:742px;width:287px;height:330px} #ip-wrap svg{width:287px;height:330px}
    .bub{right:${1920 - R}px;top:652px}
    .bub span{background:${C.paper};border:2px solid ${C.ink};border-radius:0;box-shadow:none;font-weight:900;line-height:44px;padding:8px 22px}
    .bub:after{right:120px;bottom:-9px;width:18px;height:18px;background:${C.paper};border-width:2px;border-color:${C.ink};transform:rotate(45deg)}`,
    intro: ({ C }) => `#root{font-family:${SERIF}}
    #in-bg{${paper(C)}} #in-bg:after{display:none}
    #in-tag{left:${L}px;top:66px;color:${C.ink};border:0;border-radius:0;padding:0 0 0 34px;font-size:32px;line-height:44px;font-weight:900}
    #in-tag:before{content:'';position:absolute;left:0;top:13px;width:18px;height:18px;background:${C.main}}
    #in-q{left:124px;width:auto;top:240px;font-size:48px;font-weight:700;color:${C.main};text-align:left}
    .hl{left:120px;width:1680px;top:320px;height:320px;justify-content:flex-start}
    .hl span{color:${C.ink};text-shadow:none;letter-spacing:0} .hl em,.hl.big span{color:${C.main}}
    #in-title{left:120px;width:1310px;top:236px;align-items:flex-start;color:${C.ink}}
    #in-title .a{font-size:46px;color:${C.main};opacity:1;letter-spacing:6px}
    #in-title .b{letter-spacing:0;margin-top:20px;line-height:1.3}
    #in-title .c{gap:0;margin-top:40px;padding-top:34px;position:relative}
    #in-title .c:before{content:'';position:absolute;left:0;top:0;width:1290px;height:2px;background:${C.ink};transform-origin:0 0;transform:scaleX(var(--k,1))}
    #in-title .c i{background:none;border-radius:0;color:${C.ink};font-size:40px;line-height:44px;padding:0 36px;border-left:1px solid ${C.ink}} #in-title .c i:first-child{padding-left:0;border:0}
    #in-title .d{position:absolute;right:20px;top:-170px;margin:0;line-height:44px;opacity:1;font-weight:600}
    #in-wipe{${paper(C)};transform-origin:100% 50%;box-shadow:inset 16px 0 0 ${C.main}}`,
    outro: ({ C }) => `#root{font-family:${SERIF};counter-reset:r}
    #ou-bg{${paper(C)}}
    #ou-h{left:${L}px;top:78px;font-size:104px;line-height:130px;letter-spacing:2px}
    #ou-list{left:${L}px;top:236px;gap:0}
    .row{counter-increment:r;position:relative;width:1354px;height:154px;padding:0;gap:0;background:none;border-radius:0;box-shadow:none}
    .row:before{content:counter(r,decimal-leading-zero);width:180px;flex:none;font-size:96px;font-weight:900;line-height:1;letter-spacing:-3px;color:${C.main}}
    .row:after{content:'';position:absolute;left:0;top:0;width:100%;height:1px;background:${C.ink};transform-origin:0 0;transform:scaleX(var(--k,1))}
    .ric{order:9;flex:1;width:auto;height:60px;margin:0 12px 0 48px;background:none;color:${C.ink}}
    .ric:before{content:'';flex:1;margin-right:28px;border-top:4px dotted ${C.ink}59} .ric svg{flex:none;width:48px;height:48px;stroke-width:1.6}
    .ra{font-size:50px;line-height:66px} .rb{font-size:32px;line-height:44px;color:${C.ink};opacity:.78;font-weight:600}
    #ou-task{left:${L}px;top:890px;border-radius:0;padding:0 36px;line-height:88px;font-size:42px;font-weight:900;color:${C.paper}}
    #ou-end{left:auto;right:${1920 - 1410}px;top:890px;line-height:88px;font-size:40px;font-weight:900}`,
  },
  html: {
    side: (x) => (x.layout === 'right' ? scene(x.C, COL) : ''),
    intro: ({ C }) => `${head(C)}<div style="position:absolute;left:0;top:700px;width:1920px;height:380px">${sun(1290, 120, 56, C.main)}${hills(1920, 380, 13, C.ink + '99', C.paper, WIDE)}</div>`
      + strip(C, `${sun(225, 330, 96, C.paper)}<div style="position:absolute;left:${-COL}px;top:700px;width:1920px;height:380px">${hills(1920, 380, 13, C.paper, C.main, WIDE)}</div>`),
    outro: ({ C }) => head(C) + strip(C, `${sun(225, 330, 96, C.paper)}<div style="position:absolute;left:0;top:480px;width:450px;height:600px">${hills(450, 600, 22, C.paper, C.main, TALL)}</div>`),
  },
  motion: {
    cap: (tl, el, s, e) => tl.fromTo(el, { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.14, ease: 'power2.out' }, s),
    ch: (tl, el, s, e) => {
      tl.set(el, { opacity: 1 }, s);
      tl.fromTo(el, { '--k': 0 }, { '--k': 1, duration: 0.6, ease: 'power3.inOut' }, s);
      tl.fromTo(el + ' .cht', { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, s + 0.2);
      tl.fromTo([el + ' .chn', el + ' .chs'], { opacity: 0 }, { opacity: (i) => (i ? 0.78 : 1), duration: 0.5 }, s + 0.35);
    },
    // 字卡：朱红方块先盖章，标题从线下升起，说明跟上
    card: (tl, el, s, e) => {
      tl.set(el, { opacity: 1 }, s);
      tl.fromTo(el, { '--b': 0 }, { '--b': 1, duration: 0.4, ease: 'power3.inOut' }, s); // 浮在录屏上时，底纸先铺开
      tl.fromTo(el + ' .kic', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.32, ease: 'power3.inOut' }, s);
      tl.fromTo(el + ' .klab', { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.35, ease: 'power2.out' }, s + 0.16);
      tl.fromTo(el + ' .kt', { clipPath: 'inset(0% 0% 100% 0%)', y: 40 }, { clipPath: 'inset(0% -5% 0% -5%)', y: 0, duration: 0.5, ease: 'power3.out' }, s + 0.2);
      tl.fromTo(el + ' .ks', { opacity: 0 }, { opacity: 0.8, duration: 0.4 }, s + 0.42);
    },
    // 转场：新的一页从右边翻进来，数字升起、细线展开，再向左翻走
    trans: (tl, el, s) => {
      const w = el + ' .wipe', c = el + ' .trc';
      tl.fromTo(w, { x: 1920 }, { x: 0, duration: 0.5, ease: 'power4.inOut' }, s);
      tl.fromTo(c, { '--k': 0 }, { '--k': 1, duration: 0.7, ease: 'power3.inOut' }, s + 0.36);
      tl.fromTo(c + ' .trn', { clipPath: 'inset(0% 0% 100% 0%)', y: 180 }, { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: 0.7, ease: 'power4.out' }, s + 0.34);
      tl.fromTo(c + ' .trt', { clipPath: 'inset(0% 0% 100% 0%)', y: 70 }, { clipPath: 'inset(-5% -5% -5% -5%)', y: 0, duration: 0.6, ease: 'power4.out' }, s + 0.55);
      tl.fromTo(c + ' .trs', { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' }, s + 0.75);
      tl.to([w, c], { x: -1940, duration: 0.48, ease: 'power4.inOut' }, s + 2.32);
    },
    // 金句：纸条横向展开，引文升起
    pop: (tl, el, s) => {
      tl.fromTo(el + ' .dim', { opacity: 0 }, { opacity: 1, duration: 0.25 }, s);
      tl.fromTo(el + ' .pcard', { clipPath: 'inset(50% 0% 50% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.45, ease: 'power4.inOut' }, s);
      tl.fromTo(el + ' .pa', { clipPath: 'inset(0% 0% 100% 0%)', y: 60 }, { clipPath: 'inset(0% -5% 0% -5%)', y: 0, duration: 0.55, ease: 'power4.out' }, s + 0.28);
      tl.fromTo(el + ' .pb', { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out' }, s + 0.5);
    },
    bub: (tl, el, s) => tl.fromTo(el, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }, s),
    hook: (tl, el, s, e, big) => {
      tl.set(el, { opacity: 1 }, s);
      tl.fromTo(el + ' span', { clipPath: 'inset(0% 100% 0% 0%)', x: big ? -40 : 0 }, { clipPath: 'inset(-10% -5% -10% 0%)', x: 0, duration: big ? 0.5 : 0.35, ease: 'power3.out' }, s);
    },
    // 封面：朱红竖幅落下，标题从线下升起，标签逐个排开
    title: (tl, s, end) => {
      tl.fromTo('#mg-strip', { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'power4.inOut' }, s);
      tl.fromTo('#in-title .a', { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power3.out' }, s + 0.15);
      tl.fromTo('#in-title .b', { clipPath: 'inset(0% 0% 100% 0%)', y: 90 }, { clipPath: 'inset(0% -5% 0% -5%)', y: 0, duration: 0.7, ease: 'power4.out' }, s + 0.25);
      tl.fromTo('#in-title .c', { '--k': 0 }, { '--k': 1, duration: 0.7, ease: 'power3.inOut' }, s + 0.4);
      tl.fromTo('#in-title .c i', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.12, ease: 'power3.out' }, s + 0.75);
      tl.fromTo('#in-title .d', { opacity: 0 }, { opacity: 1, duration: 0.5 }, s + 0.9);
      tl.fromTo('#in-wipe', { x: 1920 }, { x: 0, duration: 0.5, ease: 'power4.inOut' }, end - 0.5);
    },
    outro: (tl, n) => {
      tl.fromTo('#mg-strip', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'power4.inOut' }, 0.1);
      tl.fromTo('#ou-h', { clipPath: 'inset(0% 0% 100% 0%)', y: 60 }, { clipPath: 'inset(0% -5% 0% -5%)', y: 0, duration: 0.6, ease: 'power4.out' }, 0.3);
      for (let k = 0; k < n; k++) {
        tl.fromTo('#ou-r' + k, { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.9 + k * 0.7);
        tl.fromTo('#ou-r' + k, { '--k': 0 }, { '--k': 1, duration: 0.7, ease: 'power3.inOut' }, 0.9 + k * 0.7);
      }
      tl.fromTo('#ou-task', { opacity: 1, clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.5, ease: 'power3.inOut' }, 4.2);
      tl.fromTo('#ou-end', { opacity: 0 }, { opacity: 1, duration: 0.6 }, 5.0);
    },
  },
};
