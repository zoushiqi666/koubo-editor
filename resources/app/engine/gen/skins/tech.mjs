// 夜间科技：深蓝黑底的航天控制台。统一的语言是“四角角标 + 细描边 + 刻度”，动效是切片、扫描线、锁定框，不弹不晃
// ---------- 几个反复用的零件 ----------
const mix = (a, p, b) => `color-mix(in srgb,${a} ${p}%,${b})`;
/** 四角 L 形角标（用渐变画在 background 里）：颜色、臂长、粗细 */
const cor = (c, n, w) => ['0 0', '100% 0', '0 100%', '100% 100%'].flatMap((p) => [`linear-gradient(${c},${c}) ${p}/${n}px ${w}px no-repeat`, `linear-gradient(${c},${c}) ${p}/${w}px ${n}px no-repeat`]).join(',');
/** 横向刻度：每 20px 一小格 */
const tick = (c, w = 20) => `repeating-linear-gradient(90deg,${c} 0 2px,transparent 2px ${w}px)`;
/** 方格网 */
const grid = (c, n = 64) => `linear-gradient(${c} 1px,transparent 1px) 0 0/${n}px ${n}px,linear-gradient(90deg,${c} 1px,transparent 1px) 0 0/${n}px ${n}px`;
/** 光晕用的颜色：主色往深蓝里压，底子才是蓝黑而不是墨绿 */
const haze = (C, p) => mix(mix(C.main, 38, '#1B45C4'), p, C.paper);
/** 面板底色 */
const face = (C) => `linear-gradient(160deg,${haze(C, 24)},${haze(C, 9)} 70%)`;
/** 正片底图：左上、右下各一抹光 + 点阵 */
const back = (C) => `radial-gradient(circle,${C.main}3d 1.3px,transparent 1.9px) 0 0/32px 32px,radial-gradient(1100px 760px at 0 0,${haze(C, 26)},transparent 72%),radial-gradient(900px 620px at 100% 100%,${haze(C, 20)},transparent 75%),${C.paper}`;
/** 片头片尾的全屏画框：右下角留给仪表盘，不画角标 */
const frame = (C) => `#tx-frame{position:absolute;inset:40px;background:${['0 0', '100% 0', '0 100%'].flatMap((p) => [`linear-gradient(${C.main},${C.main}) ${p}/60px 5px no-repeat`, `linear-gradient(${C.main},${C.main}) ${p}/5px 60px no-repeat`]).join(',')}}`;
/** 右下角的仪表盘：有小人时是他身后的光环，没小人时填住空位；字卡在左时跟着小人到左下角 */
const dial = (C, flip) => `<svg style="position:absolute;left:${flip ? -20 : 1440}px;top:606px" width="480" height="474" viewBox="0 0 480 474" fill="none" stroke="${C.main}">
  <defs><radialGradient id="tx-g"><stop offset="0" stop-color="${C.main}" stop-opacity=".30"/><stop offset=".6" stop-color="${C.main}" stop-opacity=".09"/><stop offset="1" stop-color="${C.main}" stop-opacity="0"/></radialGradient></defs>
  <circle cx="250" cy="252" r="238" fill="url(#tx-g)" stroke="none"/>
  <circle cx="250" cy="252" r="212" stroke-opacity=".5" stroke-width="10" stroke-dasharray="2 13.86"/>
  <circle cx="250" cy="252" r="196" stroke-opacity=".28" stroke-width="1.5"/>
  <circle cx="250" cy="252" r="196" stroke-opacity=".9" stroke-width="4" stroke-dasharray="154 1077.5" transform="rotate(-160 250 252)"/>
  <circle cx="250" cy="252" r="120" stroke-opacity=".22" stroke-width="1.5" stroke-dasharray="6 8"/>
  <path d="M250 222v60M220 252h60" stroke-opacity=".6" stroke-width="2"/></svg>`;
/** 片头钩子下面的声波（这句是原声），亮的一份由动效从左扫到右 */
const wave = (C) => {
  const b = Array.from({ length: 104 }, (_, k) => { const h = Math.round(10 + 78 * Math.abs(Math.sin(k * 0.37) * Math.sin(k * 0.113 + 0.6) * Math.cos(k * 1.7))); return `<rect x="${k * 12}" y="${50 - h / 2}" width="5" height="${h}"/>`; }).join('');
  const s = (id, o) => `<svg id="${id}" width="1244" height="100" fill="${C.main}" fill-opacity="${o}">${b}</svg>`;
  return `<div id="tx-wave">${s('tx-w0', 0.22)}${s('tx-w1', 1)}</div>`;
};
const wide = (x) => x.PW >= 1000; // 画面框够宽时，转场用“编号在左、标题在右”

export default {
  id: 'tech', name: '夜间科技', tag: '深空控制台',
  colors: { main: '#22D3EE', main2: '#67E8F9', deep: '#0E7490', ink: '#EAF4FF', paper: '#080E1C' },
  ip: 'catboy', sfx: 'tech', music: 'tech',
  // 画面框 + 字幕条当成一整组，上下居中
  geo: ({ PH }) => { const PY = Math.max(36, Math.round((1080 - PH - 128) / 2)); return { PY, CAPY: PY + PH + 44 }; },
  size: (x) => ({ cap: [x.PW - 50, x.S.captionSize], chs: [350, 28, 17], ouh: [1180, 72], trt: wide(x) ? [x.PW - 640, 100, 30] : [x.PW - 110, 84], pa: [Math.min(1080, x.PW - 120) - 150, 112], title: [1230, 132], hl: [1180, 92], big: [1130, 150], kt: [340, 50, 26], cht: [340, 46] }),

  stage: (x) => {
    const { C, PX, PY, PW, PH } = x, B = 12; // B：角标离画面多远
    return {
      css: `#bg{background:${back(C)}}
    #panel{border-radius:4px;background:${mix(C.main, 5, C.paper)};box-shadow:0 0 0 1.5px ${C.main}80,0 0 44px ${C.main}2e,0 22px 60px rgba(0,0,0,.5)}
    #tx-cor{position:absolute;left:${PX - B}px;top:${PY - B}px;width:${PW + B * 2}px;height:${PH + B * 2}px;background:${cor(C.main, 46, 5)}}
    #tx-tick{position:absolute;left:${PX + 60}px;top:${PY - B}px;width:${PW - 120}px;height:5px;background:${tick(C.main + '59')}}`,
      under: x.S.side && x.layout !== 'full' ? dial(C, x.flip) : '', // 整屏录屏时画框外只剩两条窄边，不放装饰
      over: '<div id="tx-tick"></div><div id="tx-cor"></div>',
    };
  },

  css: {
    // 字幕：固定的一条控制台，字只在里面换
    captions: ({ C, PX, PW, CAPY }) => `#tx-bar{position:absolute;left:${PX}px;top:${CAPY - 16}px;width:${PW}px;height:100px;border-radius:4px;background:linear-gradient(90deg,${C.main} 5px,transparent 5px),linear-gradient(270deg,${C.main} 5px,transparent 5px),linear-gradient(90deg,${haze(C, 28)},${haze(C, 11)} 30% 70%,${haze(C, 28)});box-shadow:0 0 0 1.5px ${C.main}4d,0 14px 36px rgba(0,0,0,.4)}
    .cg span{letter-spacing:1.5px;text-shadow:0 2px 6px rgba(0,0,0,.6)}
    .cg.fs span{background:linear-gradient(90deg,${C.main} 5px,transparent 5px),linear-gradient(270deg,${C.main} 5px,transparent 5px),linear-gradient(90deg,${haze(C, 28)},${haze(C, 11)} 30% 70%,${haze(C, 28)}) ${C.paper};border-radius:4px;padding:9px 40px 11px;box-shadow:0 0 0 1.5px ${C.main}66,0 6px 18px rgba(0,0,0,.45)}`,

    side: ({ C, PY }) => {
      const top = Math.min(PY, 84), kt = top + 212;
      return `#side-chbox,.kc{border-radius:4px;background:${cor(C.main, 20, 4)},${face(C)};box-shadow:0 0 0 1.5px ${C.main}59,0 14px 36px rgba(0,0,0,.4)}
    #side-chbox{top:${top}px;height:192px;overflow:visible}
    #side-chbox:after{display:none}
    .ch{padding:19px 28px;color:${C.ink}}
    .chn{font-size:24px;opacity:1;color:${C.main};letter-spacing:3px;font-variant-numeric:tabular-nums}
    .chn i{opacity:.7}
    .cht{margin-top:3px}
    .chs{margin-top:3px;opacity:.78}
    .dots{right:28px;bottom:19px}
    .dots b,.dots b.cur{flex:1;width:auto;height:6px;border-radius:0;background:${C.main}38}
    .dots b.done{background:${C.main}99}
    .dots b.cur{background:${C.main};box-shadow:0 0 12px ${C.main}}
    #side-kbox{top:${kt}px;height:${576 - kt}px}
    .kc{padding:26px 28px;border:0}
    .kc:after{content:'';position:absolute;left:0;right:0;top:var(--y,112%);height:4px;background:${C.main2};box-shadow:0 -14px 26px 6px ${C.main}66;opacity:var(--l,0)}
    .kic{width:62px;height:62px;border-radius:4px;background:${C.main};color:${C.paper};box-shadow:0 0 22px ${C.main}59}
    .kic svg{width:38px;height:38px}
    .klab{left:108px;right:28px;top:41px;font-size:23px;letter-spacing:4px;opacity:1}
    .klab:after{content:'';position:absolute;left:92px;right:0;top:15px;height:5px;background:${tick(C.main + '80', 12)}}
    .kt{margin-top:18px}
    .ks{margin-top:7px;color:${C.ink};opacity:.8;line-height:1.36}`;
    },

    pops: (x) => {
      const { C } = x, w = wide(x);
      return `.tr,.pp{border-radius:4px}
    .wipe{background:radial-gradient(70% 90% at 22% 50%,${haze(C, 42)},transparent),${grid(C.main + '1f')},${C.paper}}
    .wipe:after{inset:28px;background:${cor(C.main, 34, 4)}}
    .tr:after{content:'';position:absolute;top:0;bottom:0;left:var(--bx,140%);width:5px;margin-left:-5px;background:${C.main2};box-shadow:0 0 30px 6px ${C.main},-90px 0 90px 20px ${C.main}40}
    .trc{color:${C.ink};${w ? 'display:grid;grid-template:auto auto/auto auto;justify-content:center;align-content:center;align-items:center;column-gap:60px' : ''}}
    .trn{font-size:${w ? 300 : 190}px;font-weight:200;color:${C.main};letter-spacing:-6px;opacity:1;font-variant-numeric:tabular-nums;${w ? 'grid-row:1/3;padding-right:60px;margin-top:-30px;' : ''}}
    .trt{letter-spacing:3px;margin-top:0;line-height:1.25;${w ? 'align-self:end' : ''}}
    .trs{font-size:${w ? 42 : 30}px;padding:0 0 0 22px;margin-top:12px;border:0;border-left:6px solid ${C.main};border-radius:0;color:${C.ink};opacity:.88;line-height:1.3;${w ? 'align-self:start;justify-self:start' : ''}}
    .dim{background:${C.paper}cc}
    #root .tr.fs{height:930px} /* 铺满时换章，底下留出字幕 */
    .pp.fs .dim{background:linear-gradient(${C.paper}cc 76%,${C.paper}26 89%)}
    .pcard{border:0;border-radius:4px;background:${tick(C.main + '73')} 50% 0/calc(100% - 120px) 7px no-repeat,${tick(C.main + '73')} 50% 100%/calc(100% - 120px) 7px no-repeat,radial-gradient(80% 120% at 50% 50%,${haze(C, 36)},${haze(C, 13)});box-shadow:0 0 0 2px ${C.main}99,0 0 70px ${C.main}4d}
    .pcard:before{content:'';position:absolute;inset:calc(var(--g,14px)*-1);background:${cor(C.main2, 54, 6)}}
    .pcard:after{content:'';position:absolute;inset:0;background:${C.main2};opacity:var(--f,0)}
    .pa{color:${C.main};letter-spacing:4px;line-height:1.25;text-shadow:0 0 34px ${C.main}66}
    .pb{margin-top:6px;letter-spacing:2px}`;
    },

    // 小人：脚下一圈光，身后一点亮，深色卫衣才不会融进底色
    ip: ({ C }) => `#ip-wrap{z-index:0}
    #ip-wrap:before{content:'';position:absolute;z-index:-1;left:0;top:60px;width:400px;height:400px;background:radial-gradient(closest-side,${C.main}5c,${C.main}26 60%,transparent)}
    #ip-wrap:after{content:'';position:absolute;z-index:-1;left:34px;top:412px;width:332px;height:50px;border-radius:50%;border:3px solid ${C.main};background:radial-gradient(closest-side,${C.main}8c,${C.main}26);box-shadow:0 0 0 7px ${C.main}21,0 0 26px ${C.main}80}
    .bub{top:572px}
    .bub span{background:${haze(C, 20)};color:${C.ink};border-radius:6px;border:3px solid ${C.main};padding:10px 24px;box-shadow:0 0 26px ${C.main}59,0 8px 20px rgba(0,0,0,.4)}
    .bub:after{width:22px;height:22px;bottom:-12px;background:${haze(C, 20)};border-width:3px;transform:rotate(45deg)}`,

    intro: ({ C }) => `#in-bg{background:radial-gradient(1200px 820px at 18% 42%,${haze(C, 38)},transparent 75%),${C.paper}}
    #in-bg:after{background:${grid(C.main + '17')}}
    ${frame(C)}
    #in-tag{left:130px;top:104px;border:0;border-left:7px solid ${C.main};border-radius:0;padding:4px 0 4px 22px;font-size:36px;letter-spacing:5px;color:${C.ink}}
    #in-q{left:130px;top:326px;width:auto;color:${C.main};font-size:44px;font-weight:700;letter-spacing:5px}
    .hl{left:130px;width:1300px;top:410px;justify-content:flex-start}
    .hl span{color:${C.ink};text-shadow:0 0 40px ${C.main}59}
    .hl em{color:${C.main}}
    .hl.big span{position:relative;color:${C.main};padding:6px 44px;margin-left:0;background:${cor(C.main2, 44, 6)},linear-gradient(${C.main}1c,${C.main}1c)}
    .hl.big em{color:${C.main2}}
    #tx-wave{position:absolute;left:130px;top:690px;width:1244px;height:100px;opacity:0}
    #tx-wave svg{position:absolute;left:0;top:0}
    #in-title{left:130px;top:0;width:1310px;height:1080px;justify-content:center;align-items:flex-start;color:${C.ink}}
    #in-title .a{font-size:50px;opacity:1;color:${C.main};letter-spacing:6px;padding-left:120px;position:relative}
    #in-title .a:before{content:'';position:absolute;left:0;top:50%;width:92px;height:9px;margin-top:-4px;background:${tick(C.main, 10)}}
    #in-title .b{--p:100%;--c:1;position:relative;margin-top:14px;line-height:1.3;letter-spacing:3px;text-shadow:0 0 50px ${C.main}73;clip-path:inset(-20% calc(100% - var(--p) - 44px) -20% -8%)}
    #in-title .b:after{content:'';position:absolute;left:calc(var(--p) + 12px);top:17%;width:16px;height:68%;background:${C.main};opacity:var(--c);box-shadow:0 0 26px ${C.main}}
    #in-title .c{gap:20px;margin-top:32px}
    #in-title .c i{border-radius:4px;background:${C.main}21;color:${C.ink};border:2px solid ${C.main};padding:9px 28px;letter-spacing:2px}
    #in-title .d{margin-top:42px;font-size:34px;font-weight:500}
    #in-wipe{background:${back(C)}}
    #in-title .a:empty,#in-title .c:empty,#in-title .d:empty{display:none}`,

    outro: ({ C }) => `#ou-bg{background:radial-gradient(1200px 820px at 15% 10%,${haze(C, 34)},transparent 75%),${C.paper}}
    #tx-net{position:absolute;inset:0;background:${grid(C.main + '14')}}
    ${frame(C)}
    #ou-h{left:120px;top:76px;width:1200px;font-size:72px;letter-spacing:5px;white-space:nowrap}
    #tx-hl{position:absolute;left:120px;top:192px;width:1200px;height:7px;background:${tick(C.main + '99')}}
    #ou-list{counter-reset:n;top:226px;width:1200px;height:608px;gap:16px}
    .row{--on:0;counter-increment:n;position:relative;flex:1;max-height:140px;width:1200px;gap:26px;padding:0 100px 0 0;border-radius:4px;background:linear-gradient(90deg,${haze(C, 24)},${haze(C, 9)} 60%);box-shadow:0 0 0 1.5px ${C.main}40}
    .row:before{content:counter(n,decimal-leading-zero);flex:none;width:112px;align-self:stretch;display:flex;align-items:center;justify-content:center;font-size:52px;font-weight:300;font-variant-numeric:tabular-nums;color:${C.main};border-right:1.5px solid ${C.main}40;box-shadow:inset calc(var(--on)*7px) 0 0 ${C.main}}
    .row:after{content:'';position:absolute;right:42px;top:50%;width:18px;height:34px;margin-top:-23px;border:solid ${C.main};border-width:0 6px 6px 0;transform:rotate(42deg) scale(var(--on));opacity:var(--on)}
    .ric{width:76px;height:76px;border-radius:4px;background:color-mix(in srgb,${C.main} calc(16% + var(--on)*84%),${C.paper});color:color-mix(in srgb,${C.paper} calc(var(--on)*100%),${C.main})}
    .ra{line-height:1.3;white-space:nowrap}
    .rb{color:${C.ink};opacity:.75;margin-top:2px;line-height:1.35}
    #ou-task{top:866px;border-radius:4px;color:${C.paper};font-weight:900;padding:12px 36px 13px 74px;white-space:nowrap;box-shadow:0 0 40px ${C.main}59}
    #ou-task:before{content:'';position:absolute;left:28px;top:50%;width:17px;height:17px;margin-top:-10px;border:solid ${C.paper};border-width:6px 6px 0 0;transform:rotate(45deg)}
    #ou-end{left:120px;top:966px;letter-spacing:6px}
    #ou-task:empty+#ou-end{top:880px}`,
  },

  html: {
    captions: () => '<div id="tx-bar"></div>',
    intro: ({ C }) => `<div id="tx-frame"></div>${dial(C)}${wave(C)}`,
    outro: ({ C }) => `<div id="tx-net"></div><div id="tx-frame"></div>${dial(C)}<div id="tx-hl"></div>`,
  },

  motion: {
    // 字幕：从左快速扫出，0.14 秒内就能读
    cap: (tl, el, s) => { tl.set(el, { opacity: 1 }, s); tl.fromTo(el, { clipPath: 'inset(-30% 60% -30% 0%)' }, { clipPath: 'inset(-30% 0% -30% 0%)', duration: 0.14, ease: 'power2.out' }, s); },
    ch: (tl, el, s) => {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'steps(3)' }, s);
      tl.fromTo([el + ' .cht', el + ' .chs'], { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% -4% 0% 0%)', duration: 0.4, stagger: 0.1, ease: 'power3.out' }, s + 0.1);
      tl.fromTo(el + ' .dots', { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.5, ease: 'power3.out' }, s + 0.2);
    },
    // 字卡：从上往下扫描出来，图标通电闪一下
    card: (tl, el, s) => {
      tl.set(el, { opacity: 1 }, s);
      tl.fromTo(el, { clipPath: 'inset(-2% -2% 100% -2%)' }, { clipPath: 'inset(-2% -2% -2% -2%)', duration: 0.42, ease: 'power2.inOut' }, s);
      tl.fromTo(el, { '--y': '-2%', '--l': 1 }, { '--y': '101%', duration: 0.42, ease: 'power2.inOut' }, s);
      tl.to(el, { '--l': 0, duration: 0.1, ease: 'none' }, s + 0.42);
      tl.fromTo(el + ' .kic', { opacity: 0 }, { keyframes: [{ opacity: 1, duration: 0.05 }, { opacity: 0.25, duration: 0.07 }, { opacity: 1, duration: 0.05 }, { opacity: 0.6, duration: 0.06 }, { opacity: 1, duration: 0.1 }], ease: 'none' }, s + 0.12);
      tl.fromTo(el + ' .kt', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% -4% 0% 0%)', duration: 0.35, ease: 'power3.out' }, s + 0.26);
      tl.fromTo(el + ' .ks', { opacity: 0, x: -12 }, { opacity: 0.8, x: 0, duration: 0.3, ease: 'power2.out' }, s + 0.38);
    },
    // 转场：横向切片参差着推进来，一道光束领头；走的时候从左边开始撤
    trans: (tl, el, s) => {
      const w = el + ' .wipe', off = [2, 0, 3, 1, 5, 2.5, 4, 0.5];
      const cut = (p, side) => 'polygon(' + [side + '% 0%', ...off.flatMap((o, k) => [k, k + 1].map((y) => (p - o * 8) + '% ' + y * 12.5 + '%')), side + '% 100%'].join(',') + ')';
      const beam = (t) => tl.fromTo(el, { '--bx': '0%' }, { '--bx': '140%', duration: 0.5, ease: 'power2.inOut' }, t);
      tl.fromTo(w, { clipPath: cut(0, 0) }, { clipPath: cut(140, 0), duration: 0.5, ease: 'power2.inOut' }, s);
      beam(s);
      tl.fromTo(el + ' .trn', { clipPath: 'inset(100% -10% 0% -10%)', y: 50 }, { clipPath: 'inset(-10% -10% -10% -10%)', y: 0, duration: 0.5, ease: 'power4.out' }, s + 0.32);
      tl.fromTo(el + ' .trt', { clipPath: 'inset(0% 100% 0% 0%)', x: -30 }, { clipPath: 'inset(0% -4% 0% 0%)', x: 0, duration: 0.5, ease: 'power3.out' }, s + 0.45);
      tl.fromTo(el + ' .trs', { opacity: 0, x: -24 }, { opacity: 0.88, x: 0, duration: 0.4, ease: 'power3.out' }, s + 0.62);
      tl.fromTo(el + ' .trc', { opacity: 1 }, { opacity: 0, duration: 0.16, ease: 'steps(3)' }, s + 2.26);
      tl.set(w, { clipPath: cut(0, 100) }, s + 2.32);
      tl.fromTo(w, { clipPath: cut(0, 100) }, { clipPath: cut(140, 100), duration: 0.5, ease: 'power2.inOut', immediateRender: false }, s + 2.33);
      beam(s + 2.33);
    },
    // 金句：一条光线横着拉开、上下打开成弹窗，四角锁定框收紧咬住
    pop: (tl, el, s) => {
      const c = el + ' .pcard';
      tl.fromTo(el + ' .dim', { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, s);
      tl.fromTo(c, { clipPath: 'inset(49.4% 50% 49.4% 50%)' }, { clipPath: 'inset(49.4% -14% 49.4% -14%)', duration: 0.16, ease: 'power3.out' }, s);
      tl.to(c, { clipPath: 'inset(-45% -14% -45% -14%)', duration: 0.26, ease: 'power3.inOut' }, s + 0.16);
      tl.fromTo(c, { '--f': 1 }, { '--f': 0, duration: 0.26, ease: 'power2.out' }, s + 0.18);
      tl.fromTo(c, { '--g': '110px' }, { '--g': '14px', duration: 0.45, ease: 'power4.out' }, s + 0.24);
      tl.fromTo(el + ' .pa', { clipPath: 'inset(-30% 100% -30% -4%)' }, { clipPath: 'inset(-30% -4% -30% -4%)', duration: 0.4, ease: 'power2.out' }, s + 0.3);
      tl.fromTo(el + ' .pb', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, s + 0.52);
      tl.to(c, { '--g': '24px', duration: 0.12, yoyo: true, repeat: 1, ease: 'power1.inOut' }, s + 1.0);
    },
    bub: (tl, el, s) => {
      tl.fromTo(el, { scaleY: 0.1, scaleX: 0.6 }, { scaleY: 1, scaleX: 1, duration: 0.24, ease: 'power4.out' }, s);
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: 'steps(3)' }, s);
    },
    // 钩子：声波跟着这句话从左扫到右；最重的一句用锁定框推近
    hook: (tl, el, s, e, big) => {
      tl.to('#tx-wave', { opacity: 1, duration: 0.15 }, s);
      tl.fromTo('#tx-w1', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: Math.max(0.3, e - s - 0.1), ease: 'none' }, s);
      if (big) {
        tl.fromTo(el, { scale: 1.35, transformOrigin: '30% 50%' }, { scale: 1, duration: 0.3, ease: 'power4.out' }, s);
        tl.fromTo(el, { opacity: 0 }, { keyframes: [{ opacity: 1, duration: 0.05 }, { opacity: 0.3, duration: 0.05 }, { opacity: 1, duration: 0.06 }], ease: 'none' }, s);
      } else {
        tl.set(el, { opacity: 1 }, s);
        tl.fromTo(el, { clipPath: 'inset(-10% 100% -10% -4%)' }, { clipPath: 'inset(-10% -4% -10% -4%)', duration: 0.35, ease: 'power2.out' }, s);
      }
    },
    // 标题：光标带着字打出来，打完闪几下；最后用切片切到正片
    title: (tl, s, end) => {
      const off = [2, 0, 3, 1, 5, 2.5, 4, 0.5], b = '#in-title .b';
      const cut = (p) => 'polygon(' + ['0% 0%', ...off.flatMap((o, k) => [k, k + 1].map((y) => (p - o * 8) + '% ' + y * 12.5 + '%')), '0% 100%'].join(',') + ')';
      tl.to('#tx-wave', { opacity: 0, duration: 0.15 }, Math.max(0, s - 0.15));
      tl.fromTo('#in-title .a', { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out' }, s);
      tl.fromTo(b, { '--p': '0%' }, { '--p': '100%', duration: 0.7, ease: 'steps(14)' }, s + 0.2);
      for (let k = 0; k < 4; k++) { tl.set(b, { '--c': 0 }, s + 1.3 + k * 0.6); tl.set(b, { '--c': 1 }, s + 1.6 + k * 0.6); }
      tl.fromTo('#in-title .c i', { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.3, stagger: 0.12, ease: 'power3.out' }, s + 0.85);
      tl.fromTo('#in-title .d', { opacity: 0 }, { opacity: 0.8, duration: 0.4 }, s + 1.25);
      tl.fromTo('#in-wipe', { clipPath: cut(0) }, { clipPath: cut(140), duration: 0.5, ease: 'power2.inOut' }, end - 0.5);
    },
    // 片尾：清单先暗着整列出现，再一条条点亮打勾
    outro: (tl, n) => {
      tl.fromTo('#ou-h', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.5, ease: 'power3.out' }, 0.3);
      tl.fromTo('#tx-hl', { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.6, ease: 'power3.inOut' }, 0.35);
      for (let k = 0; k < n; k++) {
        const r = '#ou-r' + k, t = 1.1 + k * 0.75;
        tl.fromTo(r, { opacity: 0, x: -24 }, { opacity: 0.4, x: 0, duration: 0.3, ease: 'power2.out' }, 0.55 + k * 0.08);
        tl.to(r, { opacity: 1, duration: 0.12, ease: 'steps(2)' }, t);
        tl.fromTo(r, { '--on': 0 }, { '--on': 1, duration: 0.3, ease: 'power3.out' }, t);
      }
      tl.fromTo('#ou-task', { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out' }, 4.3);
      tl.fromTo('#ou-end', { opacity: 0 }, { opacity: 1, duration: 0.5 }, 5.0);
    },
  },
};
