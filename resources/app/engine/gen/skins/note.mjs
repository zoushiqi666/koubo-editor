// 手账贴纸：方格纸上贴一张拍立得（录屏），字幕写在相纸白边上；章节是胶带、字卡是便利贴、转场是彩纸翻上来拍贴纸、片头是手账封面、片尾是打勾清单
const Y = '#FFE48C', M = '#BDE5D2', R = '#FBCDC8', HF = `'KuaiLe','NotoSC',sans-serif`, WF = `'WenKai','NotoSC',sans-serif`; // 辅助色：浅黄、薄荷、浅粉；标题字、手写字
const svg = (w, h, s) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'>${s}</svg>`)}")`;
const line = (c) => svg(300, 20, `<path d='M4 12 Q40 3 76 11 T150 10 T224 11 T296 7' fill='none' stroke='${c}' stroke-width='6' stroke-linecap='round'/>`); // 手绘波浪线
const TEAR = `polygon(${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => `${k % 2 ? 9 : 0}px ${k * 12.5}%`).join()},${[8, 7, 6, 5, 4, 3, 2, 1, 0].map((k) => `calc(100% - ${k % 2 ? 9 : 0}px) ${k * 12.5}%`).join()})`; // 胶带撕口
const tape = (c, dot, a = 0.3) => `background:${dot ? 'radial-gradient(circle,rgba(255,255,255,.75) 0 4px,transparent 5px) 0 0/22px 22px' : `repeating-linear-gradient(120deg,rgba(255,255,255,${a}) 0 9px,transparent 9px 22px)`},${c};clip-path:${TEAR};`;
const grid = (C, s = 40) => `linear-gradient(${C.ink}12 2px,transparent 2px) 0 0/${s}px ${s}px,linear-gradient(90deg,${C.ink}12 2px,transparent 2px) 0 0/${s}px ${s}px,${C.paper}`;
const mark = `linear-gradient(transparent 60%,${Y} 60% 92%,transparent 92%) no-repeat 0 0/100% 100%`; // 荧光笔
const pic = (x, y, w, vb, s) => `<svg style="position:absolute;left:${x}px;top:${y}px;overflow:visible" width="${w}" viewBox="${vb}">${s}</svg>`;
const star = (x, y, w, c, r = 0) => pic(x, y, w, '0 0 60 60', `<path transform="rotate(${r} 30 30)" d="M30 5 L37 22 55 24 41 36 46 54 30 44 14 54 19 36 5 24 23 22Z" fill="${c}" stroke="#fff" stroke-width="5" stroke-linejoin="round" style="paint-order:stroke"/>`);
const heart = (x, y, w, c, r = 0) => pic(x, y, w, '0 0 60 60', `<path transform="rotate(${r} 30 30)" d="M30 52 C6 36 6 12 20 11 Q28 11 30 20 Q32 11 40 11 C54 12 54 36 30 52Z" fill="${c}" stroke="#fff" stroke-width="7" stroke-linejoin="round" style="paint-order:stroke"/>`);
/** 右下角的杯子贴纸：没有小人时填住空位；有小人就不放 */
const mug = (C, ip, x, y, w) => { if (ip) return ''; const b = 'M84 150 H250 V236 Q250 296 190 296 H144 Q84 296 84 236Z', h = 'M248 178 q54 -8 50 36 q-4 42 -58 42';
  return pic(x, y, w, '0 0 360 360', `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff"><path d="${b}" stroke-width="34" fill="#fff"/><path d="${h}" stroke-width="54"/><path d="M60 306 H276" stroke-width="50"/><path d="M130 118 q-16 -20 0 -38 t0 -38 M196 118 q-16 -20 0 -38 t0 -38" stroke-width="34"/></g>
    <path d="M60 306 H276" stroke="${C.main2}" stroke-width="20"/><path d="${h}" stroke="${M}" stroke-width="22"/><path d="${b}" fill="${M}"/><path d="M84 150 H250 V176 H84Z" fill="${C.main}"/><path d="M130 118 q-16 -20 0 -38 t0 -38 M196 118 q-16 -20 0 -38 t0 -38" stroke="${C.main2}" stroke-width="10"/>
    <circle cx="134" cy="218" r="8" fill="${C.ink}"/><circle cx="200" cy="218" r="8" fill="${C.ink}"/><path d="M154 230 q13 14 26 0" stroke="${C.ink}" stroke-width="6"/><ellipse cx="114" cy="238" rx="13" ry="8" fill="#F59C94"/><ellipse cx="220" cy="238" rx="13" ry="8" fill="#F59C94"/></g>`); };
const ipbox = (S) => (S.side ? { l: 1498, t: 638, w: 384, cx: 1690, cy: 896, r: 184 } : { l: 1634, t: 762, w: 276, cx: 1772, cy: 948, r: 124 }); // 小人和身后圆贴纸的位置
const mir = (x, l, w) => (x.flip && x.S.side ? 1920 - l - w : l); // 字卡在左时，侧栏里的东西左右对调：原来的左边距、宽度
const narrow = (x) => x.PW < 1000, chin = (x) => 132 + Math.max(0, x.S.captionDy); // 竖屏录像很窄，字幕另垫一条纸

export default {
  id: 'note', name: '手账贴纸', tag: '方格纸、胶带、便利贴',
  colors: { main: '#E8663D', main2: '#F6A04D', deep: '#B8431F', ink: '#3A2E27', paper: '#FBF6EA' },
  ip: 'catboy', sfx: 'toon', music: '内置',
  fonts: [['KuaiLe', 'ZCOOLKuaiLe.ttf', 400], ['WenKai', 'LXGWWenKai-Medium.ttf', 500]],
  geo: ({ aspect, side }) => {
    let PW = side ? 1394 : 1476, PH = Math.round(PW / aspect); if (PH > 830) { PH = 830; PW = Math.round(830 * aspect); }
    const PY = Math.round((1080 - PH - 148) * 0.4) + 16;
    return { PX: Math.round((side ? 741 : 918) - PW / 2), PY, PW, PH, CAPY: PY + PH + 32 };
  },
  size: ({ PW, S, layout }) => ({ cap: [1310, S.captionSize * 1.2], ouh: [1080, 78], cht: [340, 54], chs: [370, 32], kt: layout === 'right' ? [340, 60, 28] : [285, 60, 26], // 新布局里长字卡名让开图标贴纸
    trt: [Math.min(960, PW - 200), 128], pa: [Math.min(1080, PW - 120) - 170, 122], title: [1130, 144], hl: [1130, 104], big: [1100, 176] }),
  stage: (x) => {
    const { C, PX, PY, PW, PH, S, ip } = x, L = PX - 16, T = PY - 16, W = PW + 32, H = PH + 16 + chin(x), B = T + H;
    const tp = (cx, cy, w, r, c, dot) => `<i style="position:absolute;left:${cx - w / 2}px;top:${cy - 21}px;width:${w}px;height:42px;transform:rotate(${r}deg);opacity:.88;${tape(c, dot)}"></i>`;
    return {
      css: `#bg{background:${grid(C)}}
    .nt-frame{position:absolute;left:${L}px;top:${T}px;width:${W}px;height:${H}px;background:#fff;border-radius:6px;box-shadow:0 2px 5px ${C.ink}33,0 18px 34px ${C.ink}2e}
    .nt-edge{position:absolute;left:0;right:0;bottom:0;height:34px;background:radial-gradient(circle at 20px 0,transparent 0 13px,${M} 14px) 0 0/40px 34px}
    #panel{border-radius:4px;box-shadow:0 0 0 1px ${C.ink}26}`,
      under: x.layout === 'full' ? '' : `<div class="nt-edge"></div>${S.side
        ? pic(mir(x, 1520, 330), 300, 330, '0 0 330 200', `<path d="M10 180 C70 120 120 190 150 140 C176 92 108 84 122 130 C136 176 214 150 236 96" fill="none" stroke="${C.main}" stroke-opacity=".5" stroke-width="5" stroke-dasharray="4 15" stroke-linecap="round"/><path d="M232 74 L318 30 L284 116 L264 88Z M264 88 L318 30" fill="#fff" stroke="${C.main}" stroke-width="5" stroke-linejoin="round"/>`) + mug(C, ip, mir(x, 1535, 320), 728, 320)
        : [60, 250, 440, 630, 820].map((y, k) => `<i style="position:absolute;right:-14px;top:${y}px;width:${k === 1 ? 96 : 70}px;height:128px;border-radius:16px 0 0 16px;background:${[M, C.main, Y, R, C.main2][k]};box-shadow:0 4px 10px ${C.ink}26"></i>`).join('') + mug(C, ip, 1666, 838, 212)}
      <div class="nt-frame"></div>`,
      over: tp(L + 14, T + 10, 150, -42, M) + tp(L + W - 14, T + 10, 150, 42, Y, 1) + star(L + W - 58, B - 46, 62, C.main2, 12) + heart(L - 14, B - 50, 56, C.main, -14),
    };
  },
  css: {
    captions: (x) => `.cg{font-family:${WF};${narrow(x) ? `left:${x.S.side ? 44 : 221}px;width:1394px;` : ''}}
    .cg span{font-size:${Math.round(x.S.captionSize * 1.2)}px;font-weight:500;letter-spacing:0;-webkit-text-stroke:1.2px ${x.C.ink}}
    .cg em{color:${x.C.deep};-webkit-text-stroke-color:${x.C.deep};background:${mark};padding:0 5px;margin:0 2px}
    .cg.fs span{position:relative;background:#fff;border-radius:4px;padding:8px 44px 10px;box-shadow:0 2px 5px ${x.C.ink}40,0 8px 20px ${x.C.ink}4d}
    .cg.fs span:before{content:'';position:absolute;left:-26px;top:-6px;width:84px;height:28px;transform:rotate(-38deg);${tape(M)}}
    .nt-strip{position:absolute;left:${x.S.side ? 60 : 237}px;top:${x.CAPY - 22}px;width:1362px;height:112px;background:#fff;border-radius:4px;box-shadow:0 8px 20px ${x.C.ink}33}`,
    side: (x) => { const { C } = x; return `#root{font-family:${WF}}
    #side-chbox{left:${mir(x, 1484, 402)}px;top:50px;width:402px;height:190px;background:none;border-radius:0;box-shadow:none;overflow:visible}
    #side-chbox:after{display:none}
    .ch{padding:0;color:${C.ink}}
    .chn{font-size:27px;font-weight:500;line-height:36px;opacity:1;letter-spacing:1px;padding-left:12px} .chn i{opacity:.75}
    .cht{position:relative;margin-top:8px;height:88px;line-height:86px;padding-left:28px;font-family:${HF};font-weight:400;color:#fff;letter-spacing:1px}
    .cht:before,.cht:after{content:'';position:absolute;inset:0;z-index:-1;${tape(C.main, 0, 0.13)}} .cht:before{background:${C.ink}30;transform:translate(3px,6px);z-index:-2}
    .chs{font-size:32px;line-height:44px;margin-top:10px;padding-left:12px;opacity:1}
    .dots{left:auto;right:8px;top:13px;bottom:auto;gap:7px} .dots b{height:12px;max-width:12px;border-radius:6px;background:${C.ink}2e} .dots b.done{background:${C.main2}} .dots b.cur{background:${C.main};width:28px;max-width:28px}
    #side-kbox{left:${mir(x, 1490, 388)}px;top:276px;width:388px;height:276px}
    .kc{--n:${Y};background:none;border:0;border-radius:0;box-shadow:none;padding:30px 22px 0 30px;display:flex;flex-direction:column;justify-content:center} .kc:nth-child(3n+2){--n:${M}} .kc:nth-child(3n){--n:${R}}
    .kc:before{content:'';position:absolute;left:14px;right:20px;bottom:12px;height:60px;z-index:-2;box-shadow:0 16px 18px ${C.ink}73;transform:skewY(-2.5deg)}
    .kc:after{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(135deg,rgba(255,255,255,.75) 49%,rgba(0,0,0,.12) 50%) no-repeat 100% 100%/42px 42px,linear-gradient(rgba(0,0,0,.05),transparent 60px),var(--n);clip-path:polygon(0 0,100% 0,100% calc(100% - 42px),calc(100% - 42px) 100%,0 100%)}
    .klab{left:112px;right:auto;top:-20px;width:150px;height:42px;line-height:42px;text-align:center;font-size:23px;font-weight:500;color:${C.ink};opacity:1;letter-spacing:4px;text-indent:4px;${tape(R)}} .kc:nth-child(3n) .klab{background-color:${M}}
    .kic{position:absolute;right:-6px;top:-26px;width:94px;height:94px;border-radius:50%;border:8px solid #fff;box-shadow:0 5px 12px ${C.ink}4d}
    .kt{position:relative;align-self:flex-start;margin:0;font-family:${HF};font-weight:400;padding-bottom:20px}
    .kt:after{content:'';position:absolute;left:-2px;right:-4px;bottom:3px;height:15px;background:${line(C.main)} 0 0/100% 100%;clip-path:inset(0 calc(100% - var(--w,100%)) 0 0)}
    .ks{font-size:30px;line-height:1.36;text-wrap:balance;margin-top:8px;color:${C.ink}}
    .ov #side-chbox:before{content:'';position:absolute;inset:-18px -16px -10px;background:${C.paper};border:6px solid #fff;border-radius:6px;box-shadow:0 2px 5px ${C.ink}40,0 10px 22px ${C.ink}40}`; },
    pops: ({ C, PW }) => `#root{font-family:${WF}}
    .tr,.pp{border-radius:4px}
    .wipe{inset:-158px -70px;background:linear-gradient(${M} 44px,${Y} 44px calc(100% - 44px),${M} calc(100% - 44px));box-shadow:0 0 30px ${C.ink}80}
    .wipe:after{inset:88px 0;background:radial-gradient(circle,rgba(255,255,255,.2) 0 5px,transparent 6px) 0 0/46px 46px,${C.main};box-shadow:0 0 14px ${C.ink}66}
    .trc{inset:0;margin:auto;width:fit-content;height:fit-content;min-width:${Math.min(760, PW - 90)}px;padding:74px 80px 62px;color:${C.ink};background:${grid(C)};border-radius:6px;border:12px solid #fff;box-shadow:0 18px 40px ${C.ink}66}
    .trn{position:absolute;left:-46px;top:-84px;width:172px;height:172px;border-radius:50%;background:${Y};border:12px solid #fff;box-shadow:0 8px 18px ${C.ink}4d;font:400 88px/148px ${HF};text-align:center;color:${C.deep};opacity:1;letter-spacing:0}
    .trt{position:relative;margin:0;font-family:${HF};font-weight:400;letter-spacing:2px;line-height:1.2;padding-bottom:26px}
    .trt:after{content:'';position:absolute;left:-10px;right:-10px;bottom:4px;height:22px;background:${line(C.main)} 0 0/100% 100%;clip-path:inset(0 calc(100% - var(--w,100%)) 0 0)}
    .trs{font-size:${Math.min(46, Math.floor(PW / 14))}px;border:0;border-radius:0;opacity:1;margin-top:22px;padding:8px 40px;${tape(M)}}
    .dim{background:${C.ink}80}
    #root .tr.fs{height:930px} /* 铺满时换章，底下留出字幕 */
    .pp.fs .dim{background:linear-gradient(${C.ink}99 76%,${C.ink}1a 89%)}
    .pcard{height:372px;margin-top:-186px;border:0;border-radius:3px;background:linear-gradient(rgba(0,0,0,.05),transparent 90px),${Y};box-shadow:0 30px 50px ${C.ink}99;padding-top:20px}
    .pcard:before{content:'';position:absolute;left:50%;top:-28px;width:250px;height:56px;margin-left:-125px;${tape(R)}}
    .pcard:after{content:'';position:absolute;inset:22px 26px;background:${svg(100, 100, `<path d='M50 6 L62 37 95 40 69 61 78 94 50 75 22 94 31 61 5 40 38 37Z' fill='${C.main2}' stroke='#fff' stroke-width='8' stroke-linejoin='round'/>`)} no-repeat 0 100%/76px 76px,${svg(100, 100, `<path d='M50 6 L62 37 95 40 69 61 78 94 50 75 22 94 31 61 5 40 38 37Z' fill='${C.main}' stroke='#fff' stroke-width='8' stroke-linejoin='round'/>`)} no-repeat 100% 0/96px 96px}
    .pa{position:relative;font-family:${HF};font-weight:400;color:${C.deep};letter-spacing:2px;line-height:1.2;padding-bottom:24px}
    .pa:after{content:'';position:absolute;left:-12px;right:-12px;bottom:2px;height:22px;background:${line(C.main)} 0 0/100% 100%;clip-path:inset(0 calc(100% - var(--w,100%)) 0 0)}
    .pb{font-size:50px;font-weight:500;margin-top:16px}`,
    ip: ({ C, S, flip }) => { const p = ipbox(S), on = flip && S.side; return `${on ? '#ip-wrap{z-index:0} #ip-wrap' : '#root'}:before{content:'';position:absolute;${on ? 'z-index:-1;' : ''}left:${p.cx - p.r - (on ? p.l : 0)}px;top:${p.cy - p.r - (on ? p.t : 0)}px;width:${p.r * 2}px;height:${p.r * 2}px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.7) 0 5px,transparent 6px) 0 0/34px 34px,${M};border:12px solid #fff;box-shadow:0 8px 20px ${C.ink}40}
    #ip-wrap{left:${p.l}px;top:${p.t}px;width:${p.w}px;height:${Math.round(p.w * 1.15)}px} #ip-wrap svg{width:100%;height:100%}
    .bub{right:${1920 - p.cx - 130}px;top:${p.t - 72}px;transform-origin:calc(100% - 120px) 110%}
    .bub span{min-width:190px;text-align:center;font:400 36px/1.2 ${HF};padding:10px 26px;border:4px solid ${C.ink};border-radius:36px 14px 32px 16px/16px 32px 14px 36px;box-shadow:0 6px 14px ${C.ink}40}
    .bub:after{right:112px;bottom:-11px;width:22px;height:22px;border-color:${C.ink}}`; },
    intro: ({ C }) => `#root{font-family:${WF}}
    #in-bg{background:radial-gradient(circle,rgba(255,255,255,.16) 0 5px,transparent 6px) 0 0/46px 46px,linear-gradient(90deg,rgba(0,0,0,.2),transparent 130px),${C.main}} #in-bg:after{display:none}
    .nt-coil{position:absolute;left:0;top:0;width:96px;height:1080px;background:${svg(96, 90, `<circle cx='70' cy='45' r='13' fill='${C.deep}'/><path d='M-6 36 Q40 14 70 45' fill='none' stroke='#fff' stroke-width='11' stroke-linecap='round'/><path d='M-6 40 Q38 20 68 47' fill='none' stroke='#0002' stroke-width='3'/>`)} 0 0/96px 90px}
    .nt-page{position:absolute;left:150px;width:1290px;top:150px;height:760px;background:${grid(C)};border:16px solid #fff;border-radius:8px;box-shadow:0 22px 46px ${C.deep}}
    .nt-t1{position:absolute;left:1290px;top:134px;width:230px;height:54px;transform:rotate(38deg);${tape(M)}} .nt-t2{position:absolute;left:84px;top:868px;width:230px;height:54px;transform:rotate(38deg);${tape(Y, 1)}}
    #in-tag{left:206px;top:118px;color:${C.ink};font-size:38px;font-weight:500;letter-spacing:3px;line-height:50px;padding:10px 44px;border:0;border-radius:0;${tape(Y)}}
    #in-q{left:150px;width:1290px;top:312px;color:${C.ink};font-size:50px;font-weight:500;letter-spacing:4px}
    .hl{left:150px;width:1290px;top:424px;height:240px} .hl span{position:relative;font-family:${HF};font-weight:400;color:${C.ink};letter-spacing:1px;text-shadow:none;padding-bottom:20px} .hl em,.hl.big span{color:${C.deep}} .hl em{background:${mark};padding:0 8px}
    .hl span:after{content:'';position:absolute;left:-14px;right:-14px;bottom:-12px;height:26px;background:${line(C.main)} 0 0/100% 100%;clip-path:inset(0 calc(100% - var(--w,100%)) 0 0)}
    #in-title{left:150px;width:1290px;top:166px;height:728px;justify-content:center;color:${C.ink}}
    #in-title .a{font-size:52px;font-weight:500;opacity:1;letter-spacing:4px}
    #in-title .b{position:relative;font-family:${HF};font-weight:400;letter-spacing:2px;line-height:1.2;margin-top:34px;padding-bottom:34px}
    #in-title .b:after{content:'';position:absolute;left:-16px;right:-16px;bottom:4px;height:28px;background:${line(C.main)} 0 0/100% 100%;clip-path:inset(0 calc(100% - var(--w,100%)) 0 0)}
    #in-title .c{gap:26px;margin-top:44px} #in-title .c i{font-size:42px;font-weight:500;color:${C.ink};background:${Y};border-radius:14px;border:7px solid #fff;padding:8px 26px;box-shadow:0 5px 12px ${C.ink}40} #in-title .c i:nth-child(3n+2){background:${M}} #in-title .c i:nth-child(3n){background:${R}}
    #in-title .d{font-size:36px;opacity:1;margin-top:44px;letter-spacing:3px}
    #in-wipe{inset:-60px -90px;background:${grid(C)};border-left:14px solid #fff;box-shadow:0 0 60px ${C.ink}99}`,
    outro: ({ C }) => `#root{font-family:${WF}}
    #ou-bg{background:${grid(C)}}
    .nt-edge{position:absolute;left:0;right:0;bottom:0;height:34px;background:radial-gradient(circle at 20px 0,transparent 0 13px,${M} 14px) 0 0/40px 34px}
    #ou-h{left:130px;top:50px;z-index:1;font:400 78px/118px ${HF};color:#fff;letter-spacing:4px;padding:0 60px 0 56px;${tape(C.main, 0, 0.13)}}
    #ou-list{left:90px;top:112px;width:1290px;min-height:720px;padding:72px 56px 22px 116px;gap:0;justify-content:space-evenly;background:radial-gradient(circle at 48px 45px,${C.ink}30 0 13px,transparent 14px) 0 0/100% 90px repeat-y,linear-gradient(90deg,transparent 92px,${R} 92px 95px,transparent 95px),#fff;border-radius:8px;box-shadow:0 2px 5px ${C.ink}33,0 18px 34px ${C.ink}2e}
    .row{position:relative;width:auto;background:none;border-radius:0;box-shadow:none;padding:16px 8px 16px 8px;gap:32px} .row+.row{border-top:3px dashed ${C.ink}30}
    .row:before{content:'';flex:none;width:70px;height:70px;border:6px solid ${C.ink};border-radius:20px 10px 18px 12px/12px 18px 10px 20px}
    .row:after{content:'';position:absolute;left:14px;top:50%;width:92px;height:84px;margin-top:-56px;background:${svg(92, 84, `<path d='M12 46 L34 70 L80 12' fill='none' stroke='${C.main}' stroke-width='14' stroke-linecap='round' stroke-linejoin='round'/>`)} 0 0/100% 100%;clip-path:inset(0 calc(100% - var(--w,100%)) 0 0)}
    .ric{order:3;margin-left:auto;width:88px;height:88px;border-radius:50%;border:8px solid #fff;background:${Y};color:${C.ink};box-shadow:0 4px 10px ${C.ink}40} .row:nth-child(4n+2) .ric{background:${M}} .row:nth-child(4n+3) .ric{background:${R}} .row:nth-child(4n) .ric{background:${C.main2}}
    .ra{font-family:${HF};font-weight:400;font-size:54px;line-height:1.2} .rb{font-size:34px;line-height:1.3;color:${C.ink}}
    #ou-task{left:110px;top:886px;border-radius:0;background:none;color:${C.ink};font-size:46px;font-weight:500;letter-spacing:1px;line-height:64px;padding:16px 56px;${tape(Y)}}
    #ou-end{left:auto;right:64px;top:196px;z-index:1;font:400 58px/1.2 ${HF};letter-spacing:2px;text-align:center;min-width:360px;padding:84px 34px 70px;background:linear-gradient(rgba(0,0,0,.05),transparent 70px),${R};box-shadow:0 16px 26px ${C.ink}40}
    #ou-end:before{content:'';position:absolute;left:50%;top:-24px;width:170px;height:48px;margin-left:-85px;${tape(M)}}`,
  },
  html: {
    captions: (x) => (narrow(x) ? '<div class="nt-strip"></div>' : ''),
    intro: ({ C, ip }) => `<div class="nt-coil"></div><div class="nt-page"></div><div class="nt-t1"></div><div class="nt-t2"></div>${mug(C, ip, 1535, 728, 320)}<div class="nt-st">${star(1560, 230, 110, Y, 10)}</div><div class="nt-st">${heart(1716, 350, 92, R, 12)}</div><div class="nt-st">${star(1600, 480, 70, M, -10)}</div>`,
    outro: ({ C, ip }) => `<div class="nt-edge"></div>${mug(C, ip, 1535, 728, 320)}${star(1478, 520, 76, C.main2, -12)}${heart(1806, 500, 66, C.main, 14)}`,
  },
  motion: {
    // 字幕：轻轻落笔，关键词的荧光笔从左划到右
    cap: (tl, el, s) => { tl.fromTo(el, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.12, ease: 'power2.out' }, s); if (document.querySelector(el + ' em')) tl.fromTo(el + ' em', { backgroundSize: '0% 100%' }, { backgroundSize: '100% 100%', duration: 0.3, stagger: 0.1, ease: 'power2.inOut' }, s + 0.12); },
    // 章节：胶带从左往右拉开贴上
    ch: (tl, el, s) => {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.1 }, s);
      tl.fromTo(el + ' .cht', { clipPath: 'inset(-10% 100% -20% 0%)' }, { clipPath: 'inset(-10% -3% -20% 0%)', duration: 0.5, ease: 'power3.inOut' }, s);
      tl.fromTo(el + ' .chs', { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.3, ease: 'power2.out' }, s + 0.4);
    },
    // 字卡：便利贴甩上来贴住，图标贴纸拍上去，再画波浪线
    card: (tl, el, s) => {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.1 }, s);
      tl.fromTo(el, { scale: 1.3, rotation: 12, y: -50 }, { scale: 1, rotation: 1.5, y: 0, duration: 0.42, ease: 'back.out(1.6)' }, s);
      tl.fromTo(el + ' .kic', { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(2.4)' }, s + 0.26);
      tl.fromTo(el + ' .kt', { '--w': '0%' }, { '--w': '100%', duration: 0.4, ease: 'power2.inOut' }, s + 0.4);
    },
    // 转场：彩纸从下面翻上来盖住照片，便签、序号贴纸依次拍上，最后整叠往上抽走
    trans: (tl, el, s) => {
      const w = el + ' .wipe', c = el + ' .trc';
      tl.fromTo(w, { y: 1240, rotation: 5 }, { y: 0, rotation: 0, duration: 0.5, ease: 'power3.out' }, s);
      tl.fromTo(c, { opacity: 0 }, { opacity: 1, duration: 0.08 }, s + 0.3);
      tl.fromTo(c, { scale: 1.5, rotation: -9, y: 0 }, { scale: 1, rotation: -1, duration: 0.4, ease: 'back.out(1.5)' }, s + 0.3);
      tl.fromTo(c + ' .trn', { opacity: 0 }, { opacity: 1, duration: 0.06 }, s + 0.56);
      tl.fromTo(c + ' .trn', { scale: 2.2, rotation: -25 }, { scale: 1, rotation: 1, duration: 0.36, ease: 'back.out(1.8)' }, s + 0.56);
      tl.fromTo(c + ' .trt', { '--w': '0%' }, { '--w': '100%', duration: 0.4, ease: 'power2.inOut' }, s + 0.72);
      tl.fromTo(c + ' .trs', { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.32, ease: 'back.out(2)' }, s + 0.82);
      tl.to([w, c], { y: -1300, rotation: -4, duration: 0.5, ease: 'power3.in' }, s + 2.3);
    },
    // 金句：大便签拍下来，贴纸晃一下，划线强调
    pop: (tl, el, s) => {
      tl.fromTo(el + ' .dim', { opacity: 0 }, { opacity: 1, duration: 0.2 }, s);
      tl.fromTo(el + ' .pcard', { opacity: 0 }, { opacity: 1, duration: 0.08 }, s);
      tl.fromTo(el + ' .pcard', { scale: 1.6, rotation: 9 }, { scale: 1, rotation: -1.5, duration: 0.42, ease: 'back.out(1.7)' }, s);
      tl.fromTo(el + ' .pa', { '--w': '0%' }, { '--w': '100%', duration: 0.45, ease: 'power2.inOut' }, s + 0.4);
      tl.fromTo(el + ' .pb', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, s + 0.35);
      tl.to(el + ' .pcard', { rotation: 1, duration: 0.18, yoyo: true, repeat: 1, ease: 'sine.inOut' }, s + 0.95);
    },
    bub: (tl, el, s) => tl.fromTo(el, { opacity: 0, scale: 0.3, rotation: -8 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.36, ease: 'back.out(2.2)' }, s),
    hook: (tl, el, s, e, big) => {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.08 }, s);
      tl.fromTo(el, { scale: big ? 1.9 : 1.15, rotation: big ? -7 : -2 }, { scale: 1, rotation: big ? -1 : 0, duration: big ? 0.4 : 0.28, ease: 'back.out(1.7)' }, s);
      tl.fromTo(el + ' span', { '--w': '0%' }, { '--w': '100%', duration: 0.45, ease: 'power2.inOut' }, s + 0.3);
    },
    // 片头标题：字拍上封面、划线、标签一张张贴，右上贴纸蹦一下，最后内页从右边翻进来
    title: (tl, s, end) => {
      tl.fromTo('#in-title .a', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, s);
      tl.fromTo('#in-title .b', { opacity: 0 }, { opacity: 1, duration: 0.08 }, s + 0.15);
      tl.fromTo('#in-title .b', { scale: 1.4, rotation: -5 }, { scale: 1, rotation: 0, duration: 0.42, ease: 'back.out(1.7)' }, s + 0.15);
      tl.fromTo('#in-title .b', { '--w': '0%' }, { '--w': '100%', duration: 0.5, ease: 'power2.inOut' }, s + 0.5);
      tl.fromTo('#in-title .c i', { opacity: 0, scale: 1.7, rotation: (k) => (k % 2 ? 14 : -14) }, { opacity: 1, scale: 1, rotation: (k) => (k % 2 ? 1.5 : -1.5), duration: 0.34, stagger: 0.13, ease: 'back.out(1.8)' }, s + 0.7);
      tl.fromTo('#in-title .d', { opacity: 0 }, { opacity: 1, duration: 0.35 }, s + 1.15);
      tl.to('.nt-st', { y: -26, duration: 0.16, stagger: 0.1, yoyo: true, repeat: 1, ease: 'sine.out' }, s + 0.6);
      tl.fromTo('#in-wipe', { x: 2150, rotation: 4 }, { x: 0, rotation: 0, duration: 0.55, ease: 'power3.inOut' }, end - 0.55);
    },
    // 片尾：逐条写下来，随后打勾
    outro: (tl, n) => {
      tl.fromTo('#ou-list', { opacity: 0, y: 60, rotation: 1.5 }, { opacity: 1, y: 0, rotation: 0, duration: 0.5, ease: 'back.out(1.3)' }, 0.1);
      tl.fromTo('#ou-h', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.5, ease: 'power3.inOut' }, 0.4);
      for (let k = 0; k < n; k++) {
        const r = '#ou-r' + k, t = 0.9 + k * 0.7;
        tl.fromTo(r, { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.35, ease: 'power2.out' }, t);
        tl.fromTo(r + ' .ric', { scale: 0, rotation: -30 }, { scale: 1, rotation: 0, duration: 0.35, ease: 'back.out(2.2)' }, t + 0.15);
        tl.fromTo(r, { '--w': '0%' }, { '--w': '100%', duration: 0.28, ease: 'power2.in' }, t + 0.36);
      }
      tl.fromTo('#ou-task', { opacity: 0, scale: 1.3, rotation: -4 }, { opacity: 1, scale: 1, rotation: -0.6, duration: 0.4, ease: 'back.out(1.7)' }, 4.2);
      tl.fromTo('#ou-end', { opacity: 0, scale: 1.5, rotation: 12 }, { opacity: 1, scale: 1, rotation: 2, duration: 0.42, ease: 'back.out(1.6)' }, 5.0);
    },
  },
};
