// 极简全屏：录屏铺满画面，信息做成半透明深色浮层；全片只有一个装饰母题——一根点睛色细线，大字从线里升起、收回线里
const LY = 612; // 片头和转场里那根细线的高度，两处一样，切过去是连着的
const line = (C, w) => `left:${960 - w / 2}px;top:${LY}px;width:${w}px;height:3px;background:linear-gradient(90deg,transparent,${C.main} 22%,${C.main} 78%,transparent)`;
const glass = (C) => `background:${C.paper}f2;box-shadow:inset 0 0 0 1px ${C.ink}24,0 10px 30px rgba(0,0,0,.28)`; // 浅色、深色录屏上都压得住
/** 胶囊放哪、最多多宽：画面两边有大块空的（竖屏录像）就放空处，不然浮在画面左上角 */
const room = ({ PX, PY, PW }) => ({ x: PX >= 520 ? 40 : PX + 40, w: PX >= 520 ? PX - 80 : PW * 0.54, y: PY >= 100 ? Math.round((PY - 68) / 2) : 36 });

export default {
  id: 'full', name: '极简全屏', tag: '录屏铺满、信息轻浮',
  colors: { main: '#FFD35C', main2: '#FFE08A', deep: '#C99A1E', ink: '#FFFFFF', paper: '#0E0F12' },
  ip: 'none', sfx: 'clear', music: 'drive', cardDur: 5,
  geo({ aspect }) {
    const PW = Math.round(Math.min(1920, 1080 * aspect)), PH = Math.round(PW / aspect), PX = Math.round((1920 - PW) / 2), PY = Math.round((1080 - PH) / 2);
    return { PX, PY, PW, PH, CAPY: (PY >= 110 ? Math.round(1080 - PY / 2) : 988) - 34 }; // 上下有黑边就把字幕放进黑边
  },
  size(x) {
    const w = room(x).w - 240 - 11 * x.chapters; // 减去编号、边距和进度点
    return { cap: [1700, x.S.captionSize], ouh: [600, 92], cht: [Math.min(520, w * 0.6), 32, 18], chs: [Math.min(360, w * 0.4), 24, 16], kt: [400, 40, 26], trt: [1500, 132], pa: [1560, 156], title: [1560, 168], hl: [1560, 112], big: [1600, 188] };
  },
  stage: ({ C, PX, PY, PW, PH }) => ({
    css: `#panel{border-radius:0;background:${C.paper}}
    #over i{position:absolute;left:${PX}px;width:${PW}px;top:${PY + PH - 260}px;height:260px;background:linear-gradient(transparent,${C.paper}59)}`,
    over: '<i></i>',
  }),
  css: {
    captions: ({ C, CAPY }) => `.cg{left:0;width:1920px}
    .cg span{font-weight:700;line-height:1.3;padding:13px 34px 15px;border-radius:18px;${glass(C)}}
    .cg.fs{top:${CAPY - 14}px}
    .cg.fs span{padding:13px 34px 15px;border-radius:18px;${glass(C)}}`,
    side: (x) => { const { C } = x, r = room(x); return `#side-chbox{left:${r.x}px;top:${r.y}px;width:auto;height:68px;background:none;box-shadow:none;border-radius:0;overflow:visible}
    #side-chbox:after,.klab,.chn i{display:none}
    /* 特别长的副标题收成省略号，不顶到右边的字卡 */
    .ch>*{flex:none}
    .ch{inset:0 auto auto 0;max-width:${r.w}px;height:68px;padding:0 28px 0 26px;display:flex;align-items:center;white-space:nowrap;border-radius:34px;color:${C.ink};${glass(C)}}
    .chn{font-size:24px;opacity:1;letter-spacing:1px;color:${C.main}}
    .cht{font-weight:800;margin:0 0 0 18px;padding-left:18px;border-left:2px solid ${C.ink}40}
    .ch>.chs{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;margin:0 0 0 16px;opacity:.72}
    .dots{position:static;margin-left:22px;gap:5px}
    .dots b,.dots b.cur{width:6px;height:6px;background:${C.ink}47}
    .dots b.done{background:${C.ink}a6}
    .dots b.cur{width:20px;background:${C.main}}
    #side-kbox{left:auto;right:${r.x}px;top:${x.PY >= 100 ? x.PY + 24 : r.y}px;width:0;height:0}
    .kc{inset:0 0 auto auto;width:max-content;max-width:${Math.round(x.PX >= 520 ? x.PX - 80 : Math.min(560, x.PW * 0.38))}px;display:grid;grid-template-columns:76px auto;column-gap:22px;align-items:center;padding:20px 32px 20px 20px;border:0;border-radius:24px;${glass(C)}}
    .kic{grid-row:1/3;width:76px;height:76px;border-radius:18px;background:${C.main};color:${C.paper};box-shadow:none}
    .kt{grid-column:2;margin:0;font-weight:800;line-height:1.25}
    .kt:last-child{grid-row:1/3}
    .ks{grid-column:2;margin:2px 0 0;font-size:26px;line-height:1.35;color:${C.ink}c4}${x.flip ? `
    /* 字卡在左：胶囊和字卡对调 */
    #side-chbox{left:auto;right:${r.x}px}
    .ch{inset:0 0 auto auto;width:max-content}
    #side-kbox{left:${r.x}px;right:auto}
    .kc{inset:0 auto auto 0}` : ''}`; },
    // 压暗到底部慢慢变浅，大字出来时字幕还看得见
    pops: ({ C }) => `.tr,.pp{left:0;top:0;width:1920px;height:1080px;border-radius:0}
    .wipe,.dim{background:linear-gradient(${C.paper}f2 76%,${C.paper}80 92%)}
    .fs .wipe,.fs .dim{background:linear-gradient(${C.paper}f2 76%,${C.paper}40 89%)}
    .wipe:after{display:none}
    .trc{--l:0;bottom:auto;height:${LY}px;justify-content:flex-end;color:${C.ink}}
    .trc:after{content:'';position:absolute;${line(C, 1200)};transform:scaleX(var(--l))}
    .trn{font-size:52px;font-weight:600;color:${C.main};opacity:1;letter-spacing:8px;text-indent:8px}
    .trt{font-weight:800;margin-top:14px;padding-bottom:18px;line-height:1.3;letter-spacing:2px}
    .trs{position:absolute;top:${LY + 3}px;margin:0;padding:22px 0 0;border:0;border-radius:0;font-size:46px;line-height:1.4;opacity:1;color:${C.ink}c4;letter-spacing:2px}
    .pcard{inset:0;width:auto;height:960px;margin:0;border:0;border-radius:0;background:none;box-shadow:none}
    .pa{font-weight:800;line-height:1.25}
    .pb{--l:0;position:relative;margin-top:24px;font-size:50px;font-weight:500;line-height:1.4;letter-spacing:2px}
    .pb:before,.pb:after{content:'';position:absolute;top:50%;width:90px;height:3px;background:${C.main};right:calc(100% + 34px);transform:scaleX(var(--l));transform-origin:100% 50%}
    .pb:after{right:auto;left:calc(100% + 34px);transform-origin:0 50%}`,
    ip: ({ C }) => `#ip-wrap{left:1656px;top:792px;width:240px;height:276px}
    #ip-wrap svg{width:240px;height:276px}
    .bub{right:236px;top:744px}
    .bub span{background:${C.ink};color:${C.paper};border:0;border-radius:20px;padding:12px 26px;box-shadow:0 8px 24px rgba(0,0,0,.35)}
    .bub:after{right:26px;bottom:-8px;width:22px;height:22px;border:0;border-radius:0 0 5px 0;background:${C.ink}}`,
    intro: ({ C }) => `#in-bg{background:radial-gradient(ellipse 1300px 620px at 50% 108%,${C.main}26,transparent),${C.paper}}
    #in-bg:after{display:none}
    #in-tag{left:96px;top:76px;padding:0 0 0 30px;border:0;border-radius:0;color:${C.ink};font-size:32px;font-weight:600;letter-spacing:3px}
    #in-tag:before{content:'';position:absolute;left:0;top:50%;width:12px;height:12px;margin-top:-5px;border-radius:50%;background:${C.main}}
    #in-line{position:absolute;${line(C, 1200)};transform:scaleX(0)}
    .hl{width:1920px;top:${LY - 260}px;height:260px;align-items:flex-end}
    .hl span{color:${C.ink};font-weight:800;padding-bottom:20px;line-height:1.25;letter-spacing:2px;text-shadow:none}
    .hl em,.hl.big span{color:${C.main}}
    #in-q{width:1920px;top:${LY + 30}px;font-size:42px;font-weight:500;color:${C.ink}b8;letter-spacing:4px}
    #in-title{width:1920px;top:0;height:${LY}px;justify-content:flex-end;color:${C.ink}}
    #in-title .a{font-size:44px;font-weight:600;color:${C.main};opacity:1;letter-spacing:4px}
    #in-title .b{font-weight:800;margin-top:14px;padding-bottom:18px;line-height:1.3;letter-spacing:2px}
    #in-title .c{position:absolute;top:${LY + 30}px;margin:0;gap:0}
    #in-title .c i{position:relative;padding:0 32px;border-radius:0;background:none;color:${C.ink}d0;font-size:42px;font-weight:500;letter-spacing:1px}
    #in-title .c i+i:before{content:'';position:absolute;left:-3px;top:50%;width:6px;height:6px;border-radius:50%;background:${C.main}}
    #in-title .d{position:absolute;left:96px;top:966px;margin:0;font-size:32px;font-weight:500}
    #in-wipe{opacity:0}`,
    outro: ({ C }) => `#ou-bg{background:radial-gradient(ellipse 1300px 620px at 0 108%,${C.main}22,transparent),${C.paper}}
    #ou-h{left:140px;top:150px;font-size:92px;font-weight:800;line-height:1.3;letter-spacing:2px}
    #ou-line{position:absolute;left:144px;top:300px;width:120px;height:4px;background:${C.main};transform-origin:0 50%}
    #ou-list{left:800px;top:138px;gap:0}
    .row{width:980px;padding:26px 0;gap:34px;border-radius:0;background:none;box-shadow:none;border-bottom:1px solid ${C.ink}2e}
    .ric{width:64px;height:64px;border-radius:0;background:none;color:${C.main}}
    .ric svg{width:54px;height:54px}
    .ra{font-size:48px;font-weight:700;line-height:1.3}
    .rb{font-size:32px;line-height:1.4;color:${C.ink}b8}
    #ou-task{left:800px;top:880px;padding:16px 36px 18px;border-radius:18px;color:${C.paper};font-size:38px;font-weight:700;letter-spacing:1px}
    #ou-end{left:140px;top:890px;font-size:44px;font-weight:500;letter-spacing:4px}`,
  },
  html: { intro: () => '<div id="in-line"></div>', outro: () => '<div id="ou-line"></div>' },
  motion: {
    cap: (tl, el, s) => tl.fromTo(el, { opacity: 0.4 }, { opacity: 1, duration: 0.1, ease: 'none' }, s), // 底条不挪动，连着说话时不闪
    ch: (tl, el, s, e) => tl.fromTo(el, { opacity: 0, x: document.getElementById('side-chbox').offsetLeft > 960 ? 36 : -36 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' }, s + Math.min(2.6, (e - s) / 2)), // 等转场收完再出来
    card: (tl, el, s) => {
      const d = document.getElementById('side-kbox').offsetLeft < 960 ? -1 : 1; // 从自己那边的画面外滑进来
      tl.fromTo(el, { opacity: 0, x: 60 * d }, { opacity: 1, x: 0, duration: 0.55, ease: 'power3.out' }, s);
      tl.fromTo(el + ' .kic', { scale: 0.5 }, { scale: 1, duration: 0.5, ease: 'power3.out' }, s + 0.08);
      tl.fromTo(el + ' .kt', { opacity: 0, x: 24 * d }, { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out' }, s + 0.16);
      if (document.querySelector(el + ' .ks')) tl.fromTo(el + ' .ks', { opacity: 0, x: 24 * d }, { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out' }, s + 0.24);
    },
    // 压暗 → 细线展开 → 标题从线里升起、副题从线下落出 → 收回线里 → 线合上
    trans: (tl, el, s) => {
      const w = el + ' .wipe', c = el + ' .trc', up = 'inset(-10% -5% 100% -5%)', dn = 'inset(100% -5% -10% -5%)', on = 'inset(-10% -5% 0% -5%)', on2 = 'inset(0% -5% -10% -5%)';
      tl.fromTo(w, { opacity: s < 0.1 ? 1 : 0 }, { opacity: 1, duration: 0.3, ease: 'power2.out' }, s); // 第一章接着片头的黑场，不闪一下录屏
      tl.fromTo(c, { '--l': 0 }, { '--l': 1, duration: 0.6, ease: 'power3.inOut' }, s + 0.05);
      tl.fromTo(c + ' .trt', { yPercent: 100, clipPath: up }, { yPercent: 0, clipPath: on, duration: 0.6, ease: 'power3.out' }, s + 0.32);
      tl.fromTo(c + ' .trs', { yPercent: -100, clipPath: dn }, { yPercent: 0, clipPath: on2, duration: 0.55, ease: 'power3.out' }, s + 0.42);
      tl.fromTo(c + ' .trn', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }, s + 0.65);
      tl.to(c + ' .trn', { opacity: 0, duration: 0.2 }, s + 2.1);
      tl.to(c + ' .trt', { yPercent: 100, clipPath: up, duration: 0.35, ease: 'power3.in' }, s + 2.12);
      tl.to(c + ' .trs', { yPercent: -100, clipPath: dn, duration: 0.35, ease: 'power3.in' }, s + 2.12);
      tl.to(c, { '--l': 0, duration: 0.35, ease: 'power3.inOut' }, s + 2.4);
      tl.to(w, { opacity: 0, duration: 0.35, ease: 'power2.inOut' }, s + 2.45);
    },
    // 大字从近处落定，之后一直极慢地往前推
    pop: (tl, el, s) => {
      tl.fromTo(el + ' .dim', { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power2.out' }, s);
      tl.fromTo(el + ' .pa', { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' }, s + 0.08);
      tl.fromTo(el + ' .pa', { scale: 1.16 }, { scale: 1, duration: 0.6, ease: 'expo.out' }, s + 0.08);
      tl.to(el + ' .pa', { scale: 1.03, duration: 1.9, ease: 'none' }, s + 0.68);
      tl.fromTo(el + ' .pb', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, s + 0.45);
      tl.fromTo(el + ' .pb', { '--l': 0 }, { '--l': 1, duration: 0.5, ease: 'power3.out' }, s + 0.7);
    },
    bub: (tl, el, s) => tl.fromTo(el, { opacity: 0, scale: 0.8, y: 10 }, { opacity: 1, scale: 1, y: 0, duration: 0.35, ease: 'power3.out' }, s),
    // 钩子：细线跟着这句话往外走，重点句放大落定
    hook: (tl, el, s, e, big) => {
      tl.fromTo('#in-line', { scaleX: 0 }, { scaleX: 1, duration: e - s - 0.2, ease: 'power1.out' }, s);
      tl.to('#in-line', { scaleX: 0, duration: 0.18, ease: 'power2.in' }, e - 0.18);
      if (big) {
        tl.fromTo(el + ' span', { opacity: 0, scale: 1.2 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'expo.out' }, s);
        tl.to(el + ' span', { scale: 1.03, duration: Math.max(0.1, e - s - 0.45), ease: 'none' }, s + 0.45);
      } else tl.fromTo(el + ' span', { yPercent: 100, clipPath: 'inset(-10% -5% 100% -5%)' }, { yPercent: 0, clipPath: 'inset(-10% -5% 0% -5%)', duration: 0.4, ease: 'power3.out' }, s);
    },
    title: (tl, s, end) => {
      tl.fromTo('#in-line', { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: 'power3.inOut' }, s + 0.02);
      tl.fromTo('#in-title .b', { yPercent: 100, clipPath: 'inset(-10% -5% 100% -5%)' }, { yPercent: 0, clipPath: 'inset(-10% -5% 0% -5%)', duration: 0.75, ease: 'power3.out' }, s + 0.35);
      tl.fromTo('#in-title .a', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, s + 0.8);
      if (document.querySelector('#in-title .c i')) tl.fromTo('#in-title .c i', { opacity: 0, y: -18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.12, ease: 'power3.out' }, s + 0.75);
      tl.fromTo('#in-title .d', { opacity: 0 }, { opacity: 0.72, duration: 0.5 }, s + 1.1);
      tl.to('#in-line', { scaleX: 0, duration: 0.4, ease: 'power3.in' }, end - 0.5);
      tl.fromTo('#in-wipe', { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.in' }, end - 0.42);
    },
    outro: (tl, n) => {
      tl.fromTo('#ou-line', { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: 'power3.inOut' }, 0.3);
      tl.fromTo('#ou-h', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 0.4);
      for (let k = 0; k < n; k++) tl.fromTo('#ou-r' + k, { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 0.9 + k * 0.7);
      tl.fromTo('#ou-task', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 4.2);
      tl.fromTo('#ou-end', { opacity: 0 }, { opacity: 1, duration: 0.6 }, 5.0);
    },
  },
};
