// 发布会：近黑舞台、超大白字、毛玻璃卡。母题是“一束追光 + 一道地平线光弧”；平时全是黑白灰，主色一次只点亮一处。动效慢而稳：从轻微模糊里浮出来，不弹不晃
/** 舞台底色：顶上一抹很淡的灯光；正片、转场、片头片尾都用同一张，切换时接得上 */
const stage = (C) => `radial-gradient(1500px 640px at 50% -14%,${C.ink}21,transparent 72%),radial-gradient(1300px 420px at 50% 112%,${C.ink}12,transparent 75%),${C.paper}`;
/** 深色毛玻璃：上沿一道亮边，左上比右下亮 */
const glass = (C, a = 'e6') => `background:linear-gradient(155deg,${C.ink}26,${C.ink}0d 52%,${C.ink}14),${C.paper}${a};box-shadow:inset 0 0 0 1.5px ${C.ink}29,inset 0 1.5px 0 ${C.ink}5c,0 26px 60px rgba(0,0,0,.45)`;
/** 地平线光弧：弧顶在 y，向两边隐去 */
const arc = (C, y, cx = 960) => `left:${cx - 800}px;top:${y - 120}px;width:1600px;height:300px;background:radial-gradient(360px 5px at 50% 120px,${C.ink},transparent),radial-gradient(circle at 50% 2720px,transparent 2500px,${C.main}2b 2596px,${C.main} 2598px,${C.main} 2600px,${C.main}45 2602px,${C.main}17 2632px,transparent 2690px);-webkit-mask:linear-gradient(90deg,transparent 4%,#000 38% 62%,transparent 96%)`;
/** 追光：从顶上打下来的光锥，--a 是摆到哪个角度 */
const beam = (C, cx = 960) => `left:${cx - 1200}px;top:-260px;width:2400px;height:1500px;background:conic-gradient(from 169deg at 50% 0,transparent,${C.ink}30 9deg 13deg,transparent 22deg);-webkit-mask:linear-gradient(#000 25%,transparent 73%);transform-origin:50% 0;transform:rotate(var(--a,0deg));opacity:var(--b,0)`;
/** 字被光扫亮：--m 从 100%（暗）到 0%（全亮） */
const lit = '--m:0%;-webkit-mask:linear-gradient(100deg,#000 45%,rgba(0,0,0,.1) 54%) var(--m) 0/220% 100% no-repeat';
const axis = (x) => (x.flip ? 1920 - x.PX - x.PW / 2 : x.PX + x.PW / 2); // 画面框中轴离近边多远：转场的大字和字幕对在一条轴线上
const floor = (x) => x.PY + x.PH + 12; // 画面框下沿：转场盖到这里为止，字幕留在外面

export default {
  id: 'keynote', name: '发布会', tag: '近黑舞台、超大白字',
  colors: { main: '#2997FF', main2: '#6CB8FF', deep: '#0A5FB8', ink: '#F5F5F7', paper: '#0B0B0F' },
  ip: 'none', sfx: 'clear', music: 'drive',
  geo: ({ aspect, side }) => {
    let PW = side ? 1376 : 1560, PH = Math.round(PW / aspect); if (PH > 850) { PH = 850; PW = Math.round(850 * aspect); }
    const PY = Math.max(40, Math.round((1080 - PH - 132) / 2));
    return { PX: side ? 48 + Math.round((1376 - PW) / 2) : Math.round((1920 - PW) / 2), PY, PW, PH, CAPY: PY + PH + 38 };
  },
  size: (x) => ({ cap: [x.ip && !x.S.side ? 1080 : Math.max(x.PW, 1100) - 40, x.S.captionSize], ouh: [1300, 120], cht: [396, 62, 24], chs: [396, 30, 17], kt: [336, 64, 28], trt: [axis(x) * 2 - 130, 190], pa: [Math.min(1120, x.PW - 90) - 150, 132], title: [1620, 208], hl: [1600, 124], big: [1600, 196] }),

  stage: ({ C, PX, PY, PW, PH }) => ({
    css: `#bg{background:${stage(C)}}
    #panel{border-radius:22px;background:${C.paper}}
    /* 画框的金属边单放一层，录屏铺满时会自动淡出 */
    #kn-ring{position:absolute;left:${PX}px;top:${PY}px;width:${PW}px;height:${PH}px;border-radius:22px;box-shadow:0 0 0 1.5px ${C.ink}40,0 0 0 9px ${C.ink}12,0 0 0 10px ${C.ink}21,0 0 130px ${C.ink}14,0 40px 80px rgba(0,0,0,.6)}`,
    over: '<div id="kn-ring"></div>',
  }),

  css: {
    captions: (x) => { const { C, PX, PW } = x, w = Math.max(PW, 1100); return `.cg{left:${PX + PW / 2 - w / 2}px;width:${w}px}
    .cg span{font-weight:700;letter-spacing:1.5px}
    .cg.fs span{padding:11px 36px 13px;border-radius:24px;${glass(C, 'eb')}}`; },

    // 章节不用框，靠字重和留白；字卡是一块玻璃，没有小人时沉到和画面框一样的底线
    side: (x) => {
      const { C, SX, PY, PH } = x, bot = x.ip ? 592 : Math.max(PY + PH, 640), h = x.ip ? 288 : 400, top = x.ip ? Math.min(PY - 4, 84) : PY - 4; // 很扁的画面框往下靠，章节不跟着下来，免得压到字卡
      return `#side-chbox{left:${SX}px;top:${top}px;height:${bot - h - top - 24}px;max-height:236px;background:none;box-shadow:none;border-radius:0;overflow:visible}
    #side-chbox:after{display:none}
    .ch{padding:0 2px;color:${C.ink}}
    .chn{font-size:25px;line-height:34px;font-weight:600;letter-spacing:1px;opacity:.72}
    .chn i{opacity:.7}
    .cht{margin-top:8px;font-weight:900;letter-spacing:0;line-height:1.24}
    .chs{margin-top:6px;font-weight:400;line-height:1.4;opacity:.76}
    .dots{position:relative;left:0;bottom:0;margin-top:22px;gap:7px}
    .dots b,.dots b.cur{flex:1;max-width:64px;width:auto;height:4px;border-radius:2px;background:${C.ink}33}
    .dots b.done{background:${C.ink}80}
    .dots b.cur{background:${C.ink};max-width:128px;flex:2}
    #side-kbox{left:${SX}px;top:${bot - h}px;height:${h}px}
    .kc{border:0;border-radius:34px;padding:${x.ip ? '24px 32px 26px' : '36px 34px'};display:flex;flex-direction:column;overflow:hidden;${glass(C)}}
    .kc:after{content:'';position:absolute;top:0;bottom:0;left:0;width:240px;background:linear-gradient(90deg,transparent,${C.ink}2b,transparent);transform:translateX(var(--s,460px)) skewX(-14deg)}
    .kic{width:${x.ip ? 54 : 76}px;height:${x.ip ? 54 : 76}px;border-radius:0;background:none;box-shadow:none;color:${C.ink};justify-content:flex-start}
    .kic svg{width:100%;height:100%;stroke-width:1.4}
    .klab{right:34px;top:${x.ip ? 36 : 58}px;font-size:23px;font-weight:500;color:${C.ink};opacity:.6;letter-spacing:2px}
    .kt{margin-top:auto;letter-spacing:0;line-height:1.24}
    .ks{margin-top:8px;font-size:29px;font-weight:400;line-height:1.38;color:${C.ink};opacity:.8;text-wrap:pretty}
    .ov #side-chbox:before{content:'';position:absolute;left:0;right:0;top:-20px;height:212px;border-radius:30px;${glass(C, 'f0')}}
    .ov .ch{zoom:.87;left:34px}
    .ov .kc{${glass(C, 'f0')}}`;
    },

    // 转场：整个舞台暗下来（只留字幕），追光扫过，大字亮起，光弧托在下面
    pops: (x) => {
      const { C } = x, y = floor(x), cx = x.PX + x.PW / 2, cw = Math.min(1120, x.PW - 90);
      return `.tr{left:0;top:0;width:1920px;height:${y}px;border-radius:0}
    .wipe{height:1080px;bottom:auto;background:${stage(C)}}
    .wipe:before{content:'';position:absolute;${arc(C, y - 150, cx)};opacity:var(--k,1);transform:scaleX(calc(.4 + var(--k,1)*.6))}
    .wipe:after{inset:auto;${beam(C, cx)}}
    .tr.fs .wipe:before{left:160px} .tr.fs .wipe:after{left:-240px}
    .trc{left:${cx - 960}px;right:${960 - cx}px;bottom:auto;height:${y - 165}px;color:${C.ink}}
    .trn{font-size:104px;font-weight:200;letter-spacing:6px;text-indent:6px;opacity:1;line-height:1.1}
    .trt{margin-top:4px;letter-spacing:2px;line-height:1.32;${lit}}
    .trs{margin-top:8px;padding:0;border:0;border-radius:0;font-size:46px;font-weight:400;letter-spacing:3px;opacity:.76}
    #root .tr.fs{height:1080px}
    .tr.fs .trc{left:0;right:0}
    .tr.fs .wipe{-webkit-mask:linear-gradient(#000 80%,transparent 88%)} .pp.fs .dim{-webkit-mask:linear-gradient(#000 80%,transparent 88%)}
    .pp{border-radius:22px}
    .dim{background:radial-gradient(70% 80% at 50% 50%,${C.paper}d9,${C.paper}f2)}
    .pcard{width:${cw}px;margin-left:-${cw / 2}px;height:400px;margin-top:-200px;border:0;border-radius:44px;overflow:hidden;${glass(C, 'f2')},0 0 120px ${C.ink}1c}
    .pcard:before{content:'';position:absolute;left:8%;right:8%;top:0;height:3px;background:linear-gradient(90deg,transparent,${C.main} 35% 65%,transparent);transform:scaleX(var(--k,1))}
    .pcard:after{content:'';position:absolute;top:0;bottom:0;left:0;width:420px;background:linear-gradient(90deg,transparent,${C.ink}26,transparent);transform:translateX(var(--s,1300px)) skewX(-14deg)}
    .pa{color:${C.ink};letter-spacing:1px;line-height:1.28}
    .pb{margin-top:10px;font-size:${x.PW < 800 ? '27px;white-space:normal;text-wrap:balance;text-align:center;padding:0 30px' : '42px'};font-weight:400;letter-spacing:2px;opacity:.8}`;
    },

    // 小人站在光里，深色衣服才不会融进底色
    ip: ({ C }) => `#ip-wrap{z-index:0}
    #ip-wrap:before{content:'';position:absolute;z-index:-1;left:-40px;top:20px;width:480px;height:480px;background:radial-gradient(closest-side,${C.ink}4d,${C.ink}1f 55%,transparent)}
    #ip-wrap:after{content:'';position:absolute;z-index:-1;left:20px;top:424px;width:360px;height:34px;background:radial-gradient(closest-side,${C.ink}8c,transparent)}
    .bub{top:606px;right:352px}
    .bub span{color:${C.ink};border:0;border-radius:24px;padding:12px 28px 14px;font-weight:700;${glass(C, 'f5')}}
    .bub:after{display:none}`,

    intro: ({ C, ip }) => `#in-bg{background:${stage(C)}}
    #in-bg:after{display:none}
    #kn-beam{position:absolute;${beam(C)}}
    #kn-arc{position:absolute;${arc(C, 850)};opacity:0}
    #in-tag{left:0;width:1920px;top:76px;padding:0;border:0;border-radius:0;text-align:center;color:${C.ink};font-size:32px;font-weight:500;letter-spacing:4px}
    #in-q{width:1920px;top:${ip ? 236 : 292}px;color:${C.ink};font-size:44px;font-weight:400;letter-spacing:4px}
    .hl{width:1920px;top:${ip ? 326 : 370}px;height:300px}
    .hl span{color:${C.ink};letter-spacing:1px;text-shadow:none}
    .hl em{color:${C.main}}
    .hl.big span{color:${C.ink}}
    #in-title{width:1920px;top:0;height:800px;justify-content:center;color:${C.ink}}
    #in-title .a{font-size:46px;font-weight:400;opacity:.8;letter-spacing:5px}
    #in-title .b{margin-top:14px;letter-spacing:2px;line-height:1.3;${lit}}
    #in-title .c{gap:20px;margin-top:26px}
    #in-title .c i{border-radius:40px;padding:12px 34px 14px;color:${C.ink};font-size:34px;font-weight:500;letter-spacing:1px;${glass(C)}}
    #in-title .d{position:absolute;left:0;width:1920px;top:952px;margin:0;text-align:center;font-size:32px;font-weight:400;opacity:.72;letter-spacing:5px}
    #in-wipe{background:${stage(C)}}`,

    // 片尾：一格一格亮起的功能墙，主色跟着正在亮的那格走，最后落在任务上
    outro: (x) => {
      const { C } = x, L = 112, W = x.ip ? 1330 : 1696;
      return `#ou-bg{background:${stage(C)}}
    #ou-h{left:${L - 4}px;top:70px;letter-spacing:2px;line-height:1.3;white-space:nowrap;${lit}}
    #ou-list{left:${L}px;top:262px;width:${W}px;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:274px;gap:22px}
    .row{--c:0;position:relative;width:auto;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:0;padding:32px 38px 30px;border-radius:34px;overflow:hidden;${glass(C)}}
    .row:last-child:nth-child(odd){grid-column:1/3}
    .row:after{content:'';position:absolute;top:0;bottom:0;left:0;width:380px;background:linear-gradient(90deg,transparent,${C.ink}2e,transparent);transform:translateX(var(--s,1800px)) skewX(-14deg)}
    .ric{width:68px;height:68px;border-radius:0;background:none;color:color-mix(in srgb,${C.main} calc(var(--c)*100%),${C.ink})}
    .ric svg{width:100%;height:100%;stroke-width:1.4}
    .ra{font-size:48px;line-height:1.3;letter-spacing:0}
    .rb{margin-top:4px;font-size:31px;line-height:1.4;font-weight:400;color:${C.ink};opacity:.78}
    #ou-task{left:${L}px;top:880px;padding:17px 42px 20px;font-size:38px;font-weight:700;letter-spacing:1px;color:#fff;white-space:nowrap}
    #ou-end{${x.ip ? `left:${L + 6}px;top:986px` : `left:auto;right:${1920 - L - W}px;top:896px`};font-weight:500;letter-spacing:4px;white-space:nowrap}
    #ou-task:empty+#ou-end{left:${L}px;right:auto;top:896px}`;
    },
  },
  html: { intro: () => '<div id="kn-beam"></div><div id="kn-arc"></div>' },

  motion: {
    cap: (tl, el, s) => tl.fromTo(el, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.18, ease: 'power2.out' }, s),
    ch: (tl, el, s, e) => {
      const t = s + Math.min(2.4, (e - s) / 2); // 等舞台亮回来再浮出来
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: 'power2.out' }, t);
      tl.fromTo(el + ' .cht', { y: 24, filter: 'blur(8px)' }, { y: 0, filter: 'blur(0px)', duration: 0.8, ease: 'power3.out' }, t);
      tl.fromTo(el + ' .dots', { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.9, ease: 'power3.inOut' }, t + 0.1);
    },
    // 字卡：整块玻璃从下面稳稳升上来，一道反光划过，图标、标题、说明依次浮出
    card: (tl, el, s) => {
      tl.fromTo(el, { opacity: 0, y: 46, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' }, s);
      tl.fromTo(el, { '--s': '-300px' }, { '--s': '460px', duration: 1, ease: 'power2.inOut' }, s + 0.25);
      tl.fromTo(el + ' .kic', { opacity: 0, scale: 0.8, transformOrigin: '0% 50%' }, { opacity: 1, scale: 1, duration: 0.6, ease: 'power3.out' }, s + 0.12);
      tl.fromTo(el + ' .kt', { opacity: 0, y: 22, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.6, ease: 'power3.out' }, s + 0.2);
      if (document.querySelector(el + ' .ks')) tl.fromTo(el + ' .ks', { opacity: 0, y: 14 }, { opacity: 0.8, y: 0, duration: 0.6, ease: 'power3.out' }, s + 0.34);
    },
    trans: (tl, el, s) => {
      const w = el + ' .wipe', c = el + ' .trc';
      tl.fromTo(w, { opacity: s < 0.1 ? 1 : 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' }, s); // 第一章接着片头的黑场，不闪一下录屏
      tl.fromTo(w, { '--b': 0 }, { '--b': 1, duration: 0.25, ease: 'power1.out' }, s + 0.1);
      tl.fromTo(w, { '--a': '34deg' }, { '--a': '-36deg', duration: 1.05, ease: 'power1.inOut' }, s + 0.1);
      tl.to(w, { '--b': 0, duration: 0.3, ease: 'power1.in' }, s + 0.85);
      tl.fromTo(w, { '--k': 0 }, { '--k': 1, duration: 0.9, ease: 'power3.out' }, s + 0.5);
      tl.fromTo(c + ' .trt', { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, s + 0.12);
      tl.fromTo(c + ' .trt', { '--m': '100%' }, { '--m': '0%', duration: 0.85, ease: 'power1.inOut' }, s + 0.24);
      tl.fromTo(c + ' .trt', { scale: 1.05 }, { scale: 1, duration: 2.3, ease: 'power2.out' }, s + 0.12);
      tl.fromTo(c + ' .trn', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, s + 0.4);
      tl.fromTo(c + ' .trs', { opacity: 0, y: -14 }, { opacity: 0.76, y: 0, duration: 0.6, ease: 'power3.out' }, s + 0.75);
      tl.fromTo(c, { opacity: 1 }, { opacity: 0, duration: 0.3, ease: 'power2.in' }, s + 2.2);
      tl.to(w, { opacity: 0, duration: 0.45, ease: 'power2.inOut' }, s + 2.38);
    },
    // 金句：玻璃从远处推到眼前，光从上沿铺开，大字由虚变实
    pop: (tl, el, s) => {
      const c = el + ' .pcard';
      tl.fromTo(el + ' .dim', { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' }, s);
      tl.fromTo(c, { opacity: 0, scale: 0.92, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'power3.out' }, s);
      tl.fromTo(c, { '--k': 0 }, { '--k': 1, duration: 0.9, ease: 'power3.out' }, s + 0.2);
      tl.fromTo(c, { '--s': '-460px' }, { '--s': '1300px', duration: 1.2, ease: 'power2.inOut' }, s + 0.25);
      tl.fromTo(el + ' .pa', { opacity: 0, scale: 1.12, filter: 'blur(12px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power3.out' }, s + 0.1);
      tl.fromTo(el + ' .pb', { opacity: 0, y: 16 }, { opacity: 0.8, y: 0, duration: 0.6, ease: 'power3.out' }, s + 0.45);
    },
    bub: (tl, el, s) => tl.fromTo(el, { opacity: 0, scale: 0.9, y: 14 }, { opacity: 1, scale: 1, y: 0, duration: 0.45, ease: 'power3.out' }, s),
    // 钩子：每句从虚到实浮出来，再极慢地往前推；最重的一句，光弧在下面亮起
    hook: (tl, el, s, e, big) => {
      const t = el + ' span', d = Math.min(big ? 0.7 : 0.5, (e - s) * 0.6);
      tl.fromTo(t, { opacity: 0, y: big ? 0 : 30, scale: big ? 1.14 : 1, filter: 'blur(14px)' }, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: d, ease: 'power3.out' }, s);
      tl.to(t, { scale: 1.035, duration: Math.max(0.1, e - s - d), ease: 'none' }, s + d);
      if (big) { tl.fromTo('#kn-arc', { opacity: 0, scaleX: 0.3 }, { opacity: 1, scaleX: 1, duration: 0.8, ease: 'power3.out' }, s + 0.1); tl.to('#kn-arc', { opacity: 0, duration: 0.2 }, e - 0.2); }
    },
    title: (tl, s, end) => {
      const b = '#in-title .b', m = '#kn-beam';
      tl.fromTo(m, { '--b': 0 }, { '--b': 1, duration: 0.3, ease: 'power1.out' }, s);
      tl.fromTo(m, { '--a': '34deg' }, { '--a': '-36deg', duration: 1.25, ease: 'power1.inOut' }, s);
      tl.to(m, { '--b': 0, duration: 0.35, ease: 'power1.in' }, s + 0.95);
      tl.fromTo(b, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, s + 0.05);
      tl.fromTo(b, { '--m': '100%' }, { '--m': '0%', duration: 1, ease: 'power1.inOut' }, s + 0.18);
      tl.fromTo(b, { scale: 1.06 }, { scale: 1, duration: end - s - 0.1, ease: 'power2.out' }, s + 0.05);
      tl.fromTo('#kn-arc', { opacity: 0, scaleX: 0.3 }, { opacity: 1, scaleX: 1, duration: 1.1, ease: 'power3.out', immediateRender: false }, s + 0.5);
      tl.fromTo('#in-title .a', { opacity: 0, y: 18 }, { opacity: 0.8, y: 0, duration: 0.6, ease: 'power3.out' }, s + 0.55);
      if (document.querySelector('#in-title .c i')) tl.fromTo('#in-title .c i', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.12, ease: 'power3.out' }, s + 0.9);
      tl.fromTo('#in-title .d', { opacity: 0 }, { opacity: 0.72, duration: 0.6 }, s + 1.3);
      tl.fromTo('#in-wipe', { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power2.inOut' }, end - 0.45);
    },
    outro: (tl, n) => {
      tl.fromTo('#ou-h', { '--m': '100%', y: 20 }, { '--m': '0%', y: 0, duration: 0.9, ease: 'power2.out' }, 0.25);
      tl.fromTo('#ou-h', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.2);
      for (let k = 0; k < n; k++) {
        const r = '#ou-r' + k, t = 1 + k * 0.75;
        tl.fromTo(r, { opacity: 0, y: 30 }, { opacity: 0.24, y: 0, duration: 0.6, ease: 'power3.out' }, 0.4 + k * 0.06);
        tl.to(r, { opacity: 1, duration: 0.6, ease: 'power2.out' }, t);
        tl.fromTo(r, { '--s': '-420px' }, { '--s': '1800px', duration: 1.3, ease: 'power1.inOut' }, t);
        tl.fromTo(r, { '--c': 0 }, { '--c': 1, duration: 0.3 }, t);
        tl.to(r, { '--c': 0, duration: 0.5 }, k < n - 1 ? t + 0.75 : 4.3); // 主色交给下一格，最后交给任务
      }
      tl.fromTo('#ou-task', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, 4.2);
      tl.fromTo('#ou-end', { opacity: 0 }, { opacity: 0.86, duration: 0.8 }, 5.0);
    },
  },
};
