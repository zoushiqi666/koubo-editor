// 代码编辑器：整个画面就是一个打开着的编辑器。录屏是一个文件标签，字幕是终端里的一行输出，字卡是一段 const，金句是命令面板，换章是在终端里跑一行命令，片尾是待办清单逐条打勾
const F = `'JBMono','NotoSC',sans-serif`; // 英文数字用等宽字体，中文落到黑体
const S = { key: '#C792EA', str: '#ECC48D', fn: '#82AAFF', num: '#F78C6C', cmt: '#8FA89B' }; // 语法配色：关键词、字符串、函数、数字、注释
const mix = (a, p, b) => `color-mix(in srgb,${a} ${p}%,${b})`;
const TOP = 58, BOT = 1036; // 标签栏下沿、状态栏上沿
const bar = (C) => mix('#000', 26, C.paper), pane = (C) => mix('#000', 13, C.paper), lift = (C) => mix(C.ink, 7, C.paper), rule = (C) => `${C.ink}24`; // 标签栏、终端和侧栏、浮起的窗口、分隔线
/** 逐字打出：--p 打到哪里，光标正好盖住半个没打完的字，--c 光标亮不亮 */
const typed = (C, sel, w, more = '') => `${sel}{--p:100%;--c:1;position:relative;clip-path:inset(-12% calc(100% - var(--p) - ${w + 8}px) -12% -60px)}
    ${sel}:after{content:'';position:absolute;left:calc(var(--p) + 4px);top:12%;width:${w}px;height:78%;background:${C.main};opacity:var(--c);${more}}`;
/** 三个窗口按钮 */
const dots = (y = 50) => `radial-gradient(circle,#FF6B61 0 7px,transparent 8px) 22px ${y}%/16px 16px no-repeat,radial-gradient(circle,#F5BF4F 0 7px,transparent 8px) 48px ${y}%/16px 16px no-repeat,radial-gradient(circle,#5FC454 0 7px,transparent 8px) 74px ${y}%/16px 16px no-repeat`;
const T = (x, y, s, o = '') => `<i style="position:absolute;left:${x}px;top:${y}px;white-space:pre;font-style:normal;${o}">${s}</i>`;
/** 行号：从 y0 到 y1，当前行 on 亮一点 */
const nums = (C, x, w, y0, y1, h, on = -1) => Array.from({ length: Math.max(0, Math.floor((y1 - y0) / h)) }, (_, k) => T(x, y0 + k * h, k + 1, `width:${w}px;text-align:right;line-height:${h}px;font-size:20px;color:${C.ink};opacity:${k === on ? 0.9 : 0.34}`)).join('');
/** 缩小的代码：一行行彩色短条，填住没有小人时的空位 */
const mini = (C, x, y, w, n, h = 22, o = 0.5) => { const c = [S.key, C.ink, S.fn, S.str, C.main, S.cmt]; let r = '';
  for (let k = 0; k < n; k++) { if (k % 7 === 5) continue; let u = [0, 1, 1, 2, 1, 0, 0][k % 7] * w * 0.08; for (let j = 0; j < 2 + (k * 5) % 3; j++) { const l = w * (0.08 + ((k * 37 + j * 53) % 23) / 100); if (u + l > w) break; r += `<rect x="${u.toFixed(0)}" y="${k * h}" width="${l.toFixed(0)}" height="${Math.round(h * 0.4)}" rx="${Math.round(h * 0.2)}" fill="${k % 7 === 6 ? S.cmt : c[(k * 3 + j * 2) % 5]}"/>`; u += l + w * 0.035; } }
  return `<svg style="position:absolute;left:${x}px;top:${y}px;opacity:${o}" width="${w}" height="${n * h}">${r}</svg>`; };
/** 一个文件标签 */
const tab = (C, x, w, name, on) => `<i class="cd-tab" style="left:${x}px;width:${w}px;${on ? `background:${C.paper};color:${C.ink};opacity:1;box-shadow:inset 0 3px 0 ${C.main}` : ''}">${name}</i>`;
const tabCss = (C) => `.cd-tab{position:absolute;top:0;height:${TOP}px;line-height:${TOP}px;font:normal 500 23px/${TOP}px ${F};text-align:center;white-space:nowrap;overflow:hidden;color:${C.ink};border-right:1.5px solid ${rule(C)}}`;
/** 片头片尾共用的整屏编辑器：标签栏、行号、状态栏 */
const shell = (C, name, y0, h, on, cmd) => `<div style="position:absolute;inset:0;font:500 22px/44px ${F};color:${C.ink}"><div style="position:absolute;left:0;right:0;top:0;height:${TOP}px;background:${bar(C)};border-bottom:1.5px solid ${rule(C)}">${tab(C, 100, 220, name, 1)}<i style="position:absolute;left:0;top:0;width:100px;height:${TOP}px;background:${dots()};transform:translateX(0)"></i></div>
    <i style="position:absolute;left:0;right:0;top:${y0 + on * h}px;height:${h}px;background:${C.ink}0b"></i>${nums(C, 0, 66, y0, BOT - 10, h, on)}${status(C, cmd)}</div>`;
const status = (C, l, r = 'UTF-8    Markdown    <b>✓</b>') => `<div style="position:absolute;left:0;right:0;top:${BOT}px;height:${1080 - BOT}px;background:${mix(C.main, 17, bar(C))};border-top:1.5px solid ${C.main}59;font:500 21px/42px ${F};color:${C.ink}"><i style="position:absolute;left:0;top:0;width:58px;height:42px;background:${C.main}"></i>${T(17, 0, '&gt;_', `color:${C.paper};font-weight:700`)}${T(82, 0, l, 'opacity:.85')}<i style="position:absolute;right:32px;top:0;white-space:pre;font-style:normal;opacity:.85">${r}</i></div>`;
/** 编辑区（行号 + 画面框 + 终端）从哪到哪；侧栏那一列的位置 */
const area = (x) => (!x.S.side ? [0, 1920] : x.flip ? [450, 1920] : [0, 1470]);
const cap = (x) => (x.S.side ? area(x)[0] + 60 : x.PX); // 终端那一行从哪开始
const termY = (x) => x.PY + x.PH + 14;
/** 每一章一个文件标签，放不下就写短一点 */
const tabs = (x) => { const [a, b] = area(x), n = Math.max(1, x.chapters), w = Math.min(212, Math.floor((b - a - 24) / n)); return { x: a, w, name: (k) => (w >= 160 ? `第${String(k + 1).padStart(2, '0')}章.md` : w >= 100 ? `${String(k + 1).padStart(2, '0')}.md` : String(k + 1).padStart(2, '0')) }; };

export default {
  id: 'code', name: '代码编辑器', tag: '标签页、终端、逐字打出',
  colors: { main: '#4EC9B0', main2: '#8BE3D1', deep: '#23796A', ink: '#E3E8F0', paper: '#1B1E26' },
  ip: 'catboy', sfx: 'keys', music: 'tech',
  fonts: [['JBMono', 'JetBrainsMono-Regular.ttf', '100 500'], ['JBMono', 'JetBrainsMono-Bold.ttf', '600 900']],
  geo: ({ aspect, side }) => {
    const W = side ? 1352 : 1540, MH = 830; let PW = W, PH = Math.round(PW / aspect); if (PH > MH) { PH = MH; PW = Math.round(MH * aspect); }
    const PX = side ? 59 + Math.round((W - PW) / 2) : Math.round((1920 - PW) / 2), PY = TOP + 14 + Math.max(0, Math.round((MH - 40 - PH) / 2));
    return { PX, PY, PW, PH, CAPY: Math.round((PY + PH + 14 + BOT) / 2) - 34 + (PH < 790 ? 16 : 0) };
  },
  size: (x) => ({ cap: [(x.S.side ? 1352 : x.ip ? 1500 - x.PX : x.PW) - 110, x.S.captionSize], ouh: [1050, 78], cht: [330, 52, 24], chs: [330, 27, 17], kt: [296, 54, 23], trt: [x.PW - (x.PW < 800 ? 90 : 170), 128], pa: x.PW < 800 ? [(x.PW - 200) * 1.8, 60] : [Math.min(1120, x.PW - 90) - 150, 108], title: [1240, 142], hl: [1230, 96], big: [1230, 146] }),

  stage: (x) => {
    const { C, PX, PY, PW, PH, SX } = x, [a, b] = area(x), t = tabs(x), ty = termY(x), n = Math.max(1, x.chapters), sx = x.flip ? 0 : 1470;
    return {
      css: `#bg{background:${C.paper}} #over{font-family:${F};color:${C.ink}}
    ${tabCss(C)}
    .cd-tab{color:${C.ink}99}
    #panel{border-radius:4px;background:${pane(C)};box-shadow:0 0 0 1.5px ${C.ink}33,0 14px 36px rgba(0,0,0,.35)}`,
      // 都放在 #over：录屏铺满时会自动淡出，两边的缝里不会漏出标签栏和状态栏
      over: `<div style="position:absolute;left:0;right:0;top:0;height:${TOP}px;background:${bar(C)};border-bottom:1.5px solid ${rule(C)}"></div>${Array.from({ length: n }, (_, k) => tab(C, t.x + k * t.w, t.w, x.chapters ? t.name(k) : '讲稿.md', (!x.S.side || !x.chapters) && !k)).join('')}
      ${nums(C, PX - 62, 46, PY + 6, PY + PH - 4, 44, 8)}${mini(C, PX + PW + 9, PY + 6, 40, Math.floor(PH / 9), 9, 0.4)}
      <div style="position:absolute;left:${a}px;width:${b - a}px;top:${ty}px;height:${BOT - ty}px;background:${pane(C)};border-top:1.5px solid ${rule(C)}"></div>
      ${PH < 790 ? T(cap(x), ty + 10, '终端', `font-size:22px;line-height:32px;padding-bottom:3px;border-bottom:3px solid ${C.main}`) + T(cap(x) + 76, ty + 10, '输出', 'font-size:22px;line-height:32px;opacity:.5') + T(cap(x) + 152, ty + 10, '问题 0', 'font-size:22px;line-height:32px;opacity:.5') : ''}
      ${x.S.side ? `<div style="position:absolute;left:${sx}px;width:450px;top:${TOP}px;height:${BOT - TOP}px;background:${pane(C)};border-${x.flip ? 'right' : 'left'}:1.5px solid ${rule(C)}"></div>${T(SX, 0, '大纲', `font-size:23px;line-height:${TOP}px;opacity:.75`)}<i style="position:absolute;left:${sx + 330}px;top:0;width:100px;height:${TOP}px;background:${dots()}"></i>${x.ip ? '' : mini(C, SX, 640, 400, 16, 24)}` : `<i style="position:absolute;left:1800px;top:0;width:100px;height:${TOP}px;background:${dots()}"></i>`}
      ${status(C, 'main*    <b>✓</b> 0 错误')}`,
    };
  },

  css: {
    // 字幕：终端里的一行输出，左边固定一个提示符，字从左往右打出来，光标跟在后面
    captions: (x) => { const { C, S: s, CAPY } = x, p = cap(x); return `#root{font-family:${F}}
    #cd-ps{position:absolute;left:${p}px;top:${CAPY - 14}px;height:96px;line-height:94px;font-size:${s.captionSize}px;font-weight:700;color:${C.main}}
    .cg{left:${p + 52}px;width:${(s.side ? 1352 : x.PW) - 52}px;justify-content:flex-start}
    .cg span{font-weight:700;letter-spacing:.5px;line-height:1.3}
    ${typed(C, '.cg span', 15, 'width:15px;')}
    .cg.fs{justify-content:center}
    .cg.fs span{clip-path:none;padding:11px 48px 13px 78px;border-radius:8px;background:${bar(C)};background:${mix(bar(C), 94, 'transparent')};box-shadow:inset 0 0 0 1.5px ${C.main}73,0 8px 24px rgba(0,0,0,.35)}
    .cg.fs span:before{content:'❯';position:absolute;left:32px;color:${C.main}}
    .cg.fs span:after{left:auto;right:26px;width:12px;top:26%;height:50%}`; },

    // 章节是大纲里的一段注释 + 标题；当前章的文件标签也在这一层点亮。字卡是一个代码片段窗口：const 关键词 = "…"
    side: (x) => { const { C, SX, SY } = x, t = tabs(x), top = TOP + 24, ov = `background:${lift(C)};box-shadow:inset 0 0 0 1.5px ${C.ink}33,0 14px 34px rgba(0,0,0,.4)`; return `#root{font-family:${F}}
    ${tabCss(C)}
    #side-chbox{left:${SX}px;top:${top}px;width:412px;height:190px;background:none;box-shadow:none;border-radius:8px;overflow:visible}
    #side-chbox:after{display:none}
    .ch{padding:6px 0 0 30px;color:${C.ink}}
    .ch:before{content:'';position:absolute;left:6px;top:12px;bottom:14px;width:3px;border-radius:2px;background:${C.main}}
    ${Array.from({ length: x.chapters }, (_, k) => `#ch-${k}:after{content:'${t.name(k)}';left:${t.x + k * t.w - SX}px;top:${-top}px;width:${t.w}px;background:${C.paper};box-shadow:inset 0 3px 0 ${C.main}}`).join('\n    ')}
    .ch:after{position:absolute;height:${TOP}px;font:normal 500 23px/${TOP}px ${F};text-align:center;white-space:nowrap;overflow:hidden;color:${C.ink};border-right:1.5px solid ${rule(C)}}
    .chn{font-size:23px;line-height:34px;font-weight:500;letter-spacing:0;opacity:1;color:${S.cmt}}
    .chn:before{content:'// ';color:${S.cmt}}
    .chn i{opacity:1}
    .cht{margin-top:4px;width:max-content;font-weight:800;line-height:1.36}
    ${typed(C, '.cht', 14)}
    .chs{margin-top:2px;line-height:1.45;opacity:.82}
    .dots{left:30px;right:12px;bottom:10px;gap:6px}
    .dots b,.dots b.cur{flex:1;width:auto;height:8px;border-radius:2px;background:${C.ink}24}
    .dots b.done{background:${C.main}73}
    .dots b.cur{background:${C.main}}
    #side-kbox{left:${SX}px;top:${x.chapters ? top + 208 : top}px;width:410px;height:${x.ip ? 280 : 306}px}
    .kc{border:0;border-radius:10px;bottom:auto;min-height:${x.ip ? 236 : 262}px;padding:62px 24px 22px;overflow:hidden;background:${dots(0).replace(/px 0%/g, 'px 17px')},linear-gradient(${bar(C)},${bar(C)}) 0 0/100% 48px no-repeat,${lift(C)};box-shadow:inset 0 0 0 1.5px ${C.ink}2e,0 16px 36px rgba(0,0,0,.36)}
    .kc:before{content:'tip.js';position:absolute;right:24px;top:0;line-height:48px;font-size:21px;font-weight:500;color:${C.ink};opacity:.6}
    .kic{position:absolute;right:22px;top:60px;width:44px;height:44px;border-radius:0;background:none;box-shadow:none;color:${C.main}}
    .kic svg{width:44px;height:44px;stroke-width:1.9}
    .klab{position:static;font-size:25px;line-height:38px;font-weight:500;letter-spacing:0;opacity:1;color:${S.fn}}
    .klab:before{content:'const ';color:${S.key}} .klab:after{content:' =';color:${C.ink}}
    .kt{margin:4px 0 0 .66em;width:max-content;font-weight:800;line-height:1.42;color:${S.str}}
    .kt:before{content:'"';position:absolute;right:100%;color:${S.str}}
    ${typed(C, '.kt', 14).replace('22px) -12%', '.62em - 16px) -12%')}
    .kt:after{content:'"';left:var(--p);top:0;width:calc(.62em + 4px);height:100%;padding-left:3px;opacity:1;color:${S.str};background:linear-gradient(${C.main},${C.main}) 2px 50%/calc(var(--c)*6px) 76% no-repeat,${lift(C)}}
    .ks{margin-top:4px;font-size:26px;line-height:1.42;font-weight:500;color:${S.cmt};text-wrap:pretty}
    .ks:before{content:'// ';color:${S.cmt}}
    .ov #side-chbox{${ov}} .ov #side-chbox .ch{padding:18px 0 0 40px} .ov .ch:before{left:18px;top:24px;bottom:22px} .ov .ch:after{display:none} .ov .dots{left:40px;right:24px;bottom:18px}
    .ov #side-chbox .cht{margin-top:0} .ov #side-chbox .chs{margin-top:0}`; },

    pops: (x) => {
      const { C, PW } = x, w = Math.min(1120, PW - 90);
      return `#root{font-family:${F}}
    .tr,.pp{border-radius:4px}
    .wipe{background:linear-gradient(${C.main},${C.main}) 0 0/100% 4px no-repeat,linear-gradient(${bar(C)},${bar(C)}) 0 4px/100% 54px no-repeat,${pane(C)}}
    .wipe:before{content:'终端';position:absolute;left:70px;top:4px;padding:0 6px;font-size:22px;line-height:51px;font-weight:500;color:${C.ink};border-bottom:3px solid ${C.main}}
    .wipe:after{inset:auto;left:76px;right:76px;bottom:52px;height:10px;border-radius:2px;background:repeating-linear-gradient(90deg,${C.main} 0 26px,transparent 26px 34px);clip-path:inset(0 calc(100% - var(--k,1)*100%) 0 0)}
    .trc{align-items:flex-start;padding:16px 70px 20px 76px;color:${C.ink}}
    .trn{font-size:44px;font-weight:500;line-height:1.5;letter-spacing:0;opacity:1;color:${C.ink};white-space:pre}
    .trn:before{content:'❯ ${PW < 800 ? '' : 'open '}第';color:${C.main}} .trn:after{content:'章.md';color:${C.main}}
    .trt{margin-top:16px;font-weight:800;letter-spacing:1px;line-height:1.36}
    ${typed(C, '.trt', 30)}
    .trs{margin-top:14px;padding:0;border:0;border-radius:0;font-size:42px;line-height:1.5;opacity:1;color:${S.cmt}}
    .trs:not(:empty):before{content:'// ';color:${S.cmt}}
    #root .tr.fs{height:936px;box-shadow:0 10px 30px rgba(0,0,0,.5)} .tr.fs .trc{padding-left:160px} .tr.fs .wipe:after{left:160px;right:160px} .tr.fs .wipe:before{left:154px} .pp.fs .dim{bottom:144px}
    .dim{background:${bar(C)};opacity:.72}
    .pcard{width:${w}px;margin-left:-${w / 2}px;height:auto;margin-top:0;top:50%;transform:translateY(-54%);align-items:stretch;padding:0 0 74px;border:0;border-radius:14px;overflow:hidden;background:${lift(C)};box-shadow:inset 0 0 0 2px ${C.ink}3d,0 30px 80px rgba(0,0,0,.6)}
    .pcard:before{content:'❯ 划重点';height:78px;padding-left:82px;font-size:32px;line-height:78px;font-weight:500;color:${C.main};background:${bar(C)};border-bottom:2px solid ${rule(C)}}
    .pcard:after{content:'↵ 记下来      esc 关闭';position:absolute;left:44px;bottom:20px;padding-left:38px;font-size:23px;line-height:34px;color:${C.ink};opacity:.6;white-space:pre}
    .pa{padding:20px 44px 22px 60px;margin:22px 22px 0;border-radius:8px;letter-spacing:1px;line-height:1.34;color:${C.ink};background:linear-gradient(${C.main},${C.main}) 0 0/10px 100% no-repeat,${mix(C.main, 24, lift(C))}}
    ${PW < 800 ? `.trc{padding:16px 26px 20px 36px} .trs{font-size:28px;white-space:normal} .pa{padding:14px 18px 16px 30px;white-space:normal;text-wrap:balance}` : ''} /* 竖屏录像很窄，折成两行 */
    .pb{margin-top:18px;padding:0 82px;font-size:${PW < 800 ? '27px;white-space:normal;text-wrap:balance;padding:0 40px' : '42px'};line-height:1.4;font-weight:500;color:${S.cmt}}
    .pb:not(:empty):before{content:'// ';color:${S.cmt}}`;
    },

    ip: ({ C }) => `#root{font-family:${F}}
    #ip-wrap{z-index:0;top:576px}
    #ip-wrap:before{content:'';position:absolute;z-index:-1;left:6px;top:28px;width:388px;height:388px;background:radial-gradient(closest-side,${C.main}52,${C.main}24 55%,transparent)}
    .bub{top:562px}
    .bub span{background:${C.main};color:${C.paper};border:0;border-radius:8px;padding:10px 24px 12px}
    .bub:after{right:36px;bottom:-9px;width:22px;height:22px;border:0;background:${C.main};transform:rotate(45deg)}`,

    intro: ({ C }) => `#root{font-family:${F}} ${tabCss(C)}
    #in-bg{background:radial-gradient(1100px 760px at 100% 100%,${mix(C.main, 13, C.paper)},transparent),${C.paper}}
    #in-bg:after{display:none}
    #in-tag{left:auto;right:36px;top:0;padding:0;border:0;border-radius:0;color:${C.ink};font-size:26px;line-height:${TOP}px;font-weight:500;letter-spacing:1px}
    #in-q{left:130px;width:auto;top:262px;font-size:44px;line-height:66px;font-weight:500;letter-spacing:0;color:${S.cmt}}
    #in-q:not(:empty):before{content:'// ';color:${S.cmt}}
    .hl{left:130px;width:1400px;top:350px;height:220px;justify-content:flex-start}
    .hl span{font-weight:800;letter-spacing:0;line-height:1.36;color:${C.ink};text-shadow:none}
    .hl em{color:${C.main}}
    .hl.big span{color:${S.str}} .hl.big em{color:${S.str}}
    ${typed(C, '.hl span', 26)}
    #in-title{left:130px;width:1400px;top:284px;align-items:flex-start;color:${C.ink}}
    #in-title .a{font-size:46px;font-weight:500;opacity:1;letter-spacing:0;color:${S.cmt}}
    #in-title .a:not(:empty):before{content:'// ';color:${S.cmt}}
    #in-title .b{margin-top:8px;height:196px;display:flex;align-items:center;letter-spacing:0;line-height:1.38;font-weight:800}
    ${typed(C, '#in-title .b', 34)}
    #in-title .c{gap:0 30px;margin-top:26px;align-items:center;font-size:38px;line-height:1.5;font-weight:500}
    #in-title .c:not(:empty):before{content:'tags = [';color:${S.fn};margin-right:-14px} #in-title .c:not(:empty):after{content:']';color:${S.fn};margin-left:-14px}
    #in-title .c i{padding:0;border-radius:0;background:none;color:${S.str};font-size:38px;font-weight:500}
    #in-title .c i:before{content:'"';color:${S.str}} #in-title .c i:after{content:'"';color:${S.str}}
    #in-title .d{margin-top:22px;font-size:34px;opacity:1;letter-spacing:0;color:${C.ink}}
    #in-title .d:not(:empty):before{content:'author: ';color:${S.key}}
    #in-title .a:empty{display:block;height:69px}
    #in-title .c:empty,#in-title .d:empty{display:none}
    #in-wipe{background:linear-gradient(${C.main},${C.main}) 0 0/100% 5px no-repeat,${C.paper}}`,

    outro: (x) => { const { C } = x; return `#root{font-family:${F}} ${tabCss(C)}
    #ou-bg{background:radial-gradient(1100px 760px at 100% 100%,${mix(C.main, 13, C.paper)},transparent),${C.paper}}
    #ou-h{left:186px;top:88px;letter-spacing:0;line-height:1.36;font-weight:800;white-space:nowrap}
    #ou-h:before{content:'#';position:absolute;right:calc(100% + 18px);color:${S.key}}
    ${typed(C, '#ou-h', 22).replace('position:relative;', '').replace('-60px)', '-100px)')}
    #ou-list{left:112px;top:214px;gap:14px}
    .row{--on:0;position:relative;width:${x.ip ? 1360 : 1696}px;height:148px;gap:0;padding:0 34px 0 128px;border-radius:10px;background:${mix(C.main, 6, lift(C))};box-shadow:inset 0 0 0 1.5px ${C.ink}1f}
    .row:before{content:'';position:absolute;left:36px;top:46px;width:56px;height:56px;border-radius:8px;border:4px solid color-mix(in srgb,${C.main} calc(var(--on)*100%),${C.ink}73);background:color-mix(in srgb,${C.main} calc(var(--on)*100%),transparent)}
    .row:after{content:'';position:absolute;left:55px;top:53px;width:18px;height:34px;border:solid ${C.paper};border-width:0 7px 7px 0;transform:rotate(42deg) scale(var(--on));opacity:var(--on)}
    .ric{order:9;margin-left:auto;width:60px;height:60px;border-radius:0;background:none;color:${C.ink};opacity:.4}
    .ric svg{width:54px;height:54px;stroke-width:1.7}
    .ra{font-size:46px;line-height:1.34;font-weight:800}
    .rb{margin-top:0;font-size:30px;line-height:1.45;color:${S.cmt}}
    .rb:not(:empty):before{content:'// ';color:${S.cmt}}
    #ou-task{left:112px;top:880px;padding:12px 34px 14px;border-radius:8px;font-size:38px;color:${C.paper};letter-spacing:0;white-space:nowrap}
    #ou-end{left:${x.ip ? 112 : 1300}px;top:${x.ip ? 966 : 894}px;${x.ip ? '' : 'width:508px;text-align:right;'}font-size:34px;font-weight:500;letter-spacing:0;color:${S.cmt};white-space:nowrap}
    #ou-task:empty+#ou-end{left:112px;top:894px;width:auto}`; },
  },
  html: {
    captions: () => '<div id="cd-ps">❯</div>',
    intro: (x) => shell(x.C, '开场.md', 119, 62, 5, 'main*    正在输入…') + (x.ip ? '' : mini(x.C, 1560, 560, 300, 20, 22, 0.42)),
    outro: ({ C }) => shell(C, '要点.md', 108, 62, 0, 'main*    <b>✓</b> 全部完成'),
  },

  motion: {
    // 字幕 0.22 秒内打完，不耽误看
    cap: (tl, el, s, e) => {
      const n = document.querySelector(el).textContent.length, t = el + ' span';
      tl.set(el, { opacity: 0 }, s); tl.set(el, { opacity: 1 }, s + 0.04); // 等上一句退干净，两句不叠在一起
      if (document.querySelector(el).classList.contains('fs')) { tl.fromTo(el, { clipPath: 'inset(-20% 35% -20% 35%)' }, { clipPath: 'inset(-20% 0% -20% 0%)', duration: 0.16, ease: 'power2.out' }, s); return; }
      tl.fromTo(t, { '--p': '20%' }, { '--p': '100%', duration: Math.min(0.22, (e - s) / 3), ease: `steps(${Math.max(3, n)})` }, s);
      for (let k = s + 0.7; k < e - 0.3; k += 0.7) { tl.set(t, { '--c': 0 }, k); tl.set(t, { '--c': 1 }, k + 0.35); }
    },
    ch: (tl, el, s) => {
      const h = el + ' .cht', n = document.querySelector(h).textContent.length;
      tl.set(el, { opacity: 1 }, s);
      tl.fromTo([el + ' .chn', el + ' .chs', el + ' .dots'], { opacity: 0 }, { opacity: 1, duration: 0.15, stagger: 0.18, ease: 'steps(3)' }, s + 0.1);
      tl.fromTo(h, { '--p': '0%', '--c': 1 }, { '--p': '100%', duration: 0.5, ease: `steps(${n})` }, s + 0.2);
      tl.set(h, { '--c': 0 }, s + 1.1);
    },
    // 字卡：窗口先弹出标题栏、再往下拉开，然后一行一行敲出来
    card: (tl, el, s) => {
      const h = el + ' .kt', n = document.querySelector(h).textContent.length;
      tl.set(el, { opacity: 1 }, s);
      tl.fromTo(el, { clipPath: 'inset(-10% -10% 82% -10%)', y: 14 }, { clipPath: 'inset(-10% -10% -14% -10%)', y: 0, duration: 0.32, ease: 'power3.out' }, s);
      tl.fromTo(el + ' .klab', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.22, ease: 'steps(9)' }, s + 0.14);
      tl.fromTo(h, { opacity: 0 }, { opacity: 1, duration: 0.01 }, s + 0.36);
      tl.fromTo(h, { '--p': '0%', '--c': 1 }, { '--p': '100%', duration: 0.06 * Math.min(10, n) + 0.1, ease: `steps(${n})` }, s + 0.36);
      tl.fromTo(el + ' .kic', { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.25, ease: 'power3.out' }, s + 0.4);
      if (document.querySelector(el + ' .ks')) tl.fromTo(el + ' .ks', { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.3, ease: 'steps(3)' }, s + 0.8);
      for (let k = 0; k < 3; k++) { tl.set(h, { '--c': 0 }, s + 1.2 + k * 0.7); tl.set(h, { '--c': 1 }, s + 1.55 + k * 0.7); }
      tl.set(h, { '--c': 0 }, s + 3.6);
    },
    // 换章：终端从底下拉满画面，敲一行 open，回车，标题打出来，进度条走完，终端收回去
    trans: (tl, el, s) => {
      const w = el + ' .wipe', c = el + ' .trc', h = c + ' .trt', n = document.querySelector(h).textContent.length;
      tl.fromTo(el, { clipPath: s < 0.1 ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.3, ease: 'power3.inOut' }, s);
      tl.fromTo(c + ' .trn', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.38, ease: 'steps(14)' }, s + 0.22);
      tl.fromTo(h, { opacity: 0 }, { opacity: 1, duration: 0.01 }, s + 0.7);
      tl.fromTo(h, { '--p': '0%', '--c': 1 }, { '--p': '100%', duration: 0.5, ease: `steps(${n})` }, s + 0.7);
      tl.fromTo(w, { '--k': 0 }, { '--k': 1, duration: 1.3, ease: 'steps(24)' }, s + 0.7);
      tl.fromTo(c + ' .trs', { opacity: 0 }, { opacity: 1, duration: 0.15, ease: 'steps(3)' }, s + 1.22);
      tl.set(h, { '--c': 0 }, s + 1.35); tl.set(h, { '--c': 1 }, s + 1.7); // 剪映草稿截 1.5 秒那一帧，这时光标是灭的，不和草稿里的字相碰
      tl.fromTo(el, { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(100% 0% 0% 0%)', duration: 0.35, ease: 'power3.inOut', immediateRender: false }, s + 2.4);
    },
    // 金句：命令面板从上面落下来，选中条扫过去，字跟着亮
    pop: (tl, el, s) => {
      const c = el + ' .pcard';
      tl.fromTo(el + ' .dim', { opacity: 0 }, { opacity: 0.72, duration: 0.18, ease: 'none' }, s);
      tl.fromTo(c, { opacity: 0, yPercent: -54, y: -70 }, { opacity: 1, yPercent: -54, y: 0, duration: 0.3, ease: 'power4.out' }, s);
      tl.fromTo(c, { clipPath: 'inset(-20% -10% 70% -10%)' }, { clipPath: 'inset(-20% -10% -30% -10%)', duration: 0.35, ease: 'power3.inOut' }, s + 0.12);
      tl.fromTo(el + ' .pa', { clipPath: 'inset(0% 100% 0% 0% round 8px)' }, { clipPath: 'inset(0% 0% 0% 0% round 8px)', duration: 0.42, ease: 'steps(12)' }, s + 0.26);
      tl.fromTo(el + ' .pb', { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'steps(3)' }, s + 0.74);
    },
    bub: (tl, el, s) => {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'none' }, s);
      tl.fromTo(el, { scaleX: 0.2, scaleY: 1 }, { scaleX: 1, duration: 0.24, ease: 'steps(6)' }, s);
    },
    // 钩子：跟着说话的节奏打出来；最重的一句当成字符串，选中一下
    hook: (tl, el, s, e, big) => {
      const t = el + ' span', n = document.querySelector(t).textContent.length, d = Math.min((e - s) * 0.55, 0.075 * n);
      tl.set(el, { opacity: 1 }, s);
      tl.fromTo(t, { '--p': '0%', '--c': 1 }, { '--p': '100%', duration: d, ease: `steps(${n})` }, s);
      for (let k = s + d + 0.3; k < e - 0.3; k += 0.6) { tl.set(t, { '--c': 0 }, k); tl.set(t, { '--c': 1 }, k + 0.3); }
      if (big) tl.fromTo(t, { backgroundImage: 'linear-gradient(rgba(130,170,255,.26),rgba(130,170,255,.26))', backgroundRepeat: 'no-repeat', backgroundSize: '0% 100%' }, { backgroundSize: '100% 100%', duration: 0.25, ease: 'steps(6)' }, s + d + 0.15);
    },
    title: (tl, s, end) => {
      const b = '#in-title .b', n = document.querySelector(b).textContent.length;
      tl.fromTo('#in-title .a', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.35, ease: 'steps(12)' }, s + 0.05);
      tl.fromTo(b, { opacity: 0 }, { opacity: 1, duration: 0.01 }, s + 0.4);
      tl.fromTo(b, { '--p': '0%', '--c': 1 }, { '--p': '100%', duration: 0.75, ease: `steps(${n})` }, s + 0.4);
      for (let k = 0; k < 3; k++) { tl.set(b, { '--c': 0 }, s + 1.5 + k * 0.6); tl.set(b, { '--c': 1 }, s + 1.8 + k * 0.6); }
      tl.fromTo('#in-title .c', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% -4% 0% 0%)', duration: 0.5, ease: 'steps(18)' }, s + 1.2);
      tl.fromTo('#in-title .d', { opacity: 0 }, { opacity: 1, duration: 0.15, ease: 'steps(3)' }, s + 1.75);
      tl.fromTo('#in-wipe', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.45, ease: 'power3.inOut' }, end - 0.45);
    },
    // 片尾：清单整列先在，一条条打勾点亮
    outro: (tl, n) => {
      const h = '#ou-h', m = document.querySelector(h).textContent.length;
      tl.fromTo(h, { opacity: 0 }, { opacity: 1, duration: 0.01 }, 0.3);
      tl.fromTo(h, { '--p': '0%', '--c': 1 }, { '--p': '100%', duration: 0.45, ease: `steps(${m})` }, 0.3);
      tl.set(h, { '--c': 0 }, 1.4);
      for (let k = 0; k < n; k++) {
        const r = '#ou-r' + k, t = 1.2 + k * 0.7;
        tl.fromTo(r, { opacity: 0, x: -14 }, { opacity: 0.42, x: 0, duration: 0.2, ease: 'steps(3)' }, 0.6 + k * 0.08);
        tl.to(r, { opacity: 1, duration: 0.1, ease: 'none' }, t);
        tl.fromTo(r, { '--on': 0 }, { '--on': 1, duration: 0.25, ease: 'back.out(2)' }, t);
      }
      tl.fromTo('#ou-task', { opacity: 1, clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.45, ease: 'steps(14)' }, 4.2);
      tl.fromTo('#ou-end', { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'steps(3)' }, 5.0);
    },
  },
};
