// 综艺花字：明黄底、放射线、波点，大字一律“白字 + 黑边 + 色边 + 厚度”的花字，垫在斜放的色块上；东西都是砸下来、压扁、弹回去
// 五个颜色各管一样：paper 明黄底、main 主色块、main2 第二色、deep 第三色、ink 描边和字
const KL = `'KuaiLe','NotoSC',sans-serif`;
const url = (w, h, s) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${s}</svg>`)}")`;
const rnd = (k) => { const v = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); }; // 固定的“随机”，每次生成都一样
const rays = (c, a = 7, at = '50% 50%') => `repeating-conic-gradient(from 3deg at ${at},${c} 0 ${a}deg,transparent ${a}deg ${a * 2}deg)`;
const dots = (c, r = 4, s = 26) => `radial-gradient(circle,${c} 0 ${r}px,transparent ${r + 0.8}px) 0 0/${s}px ${s}px`;
/** 花字描边：r 圈半径（em），n 个方向，dy 往下挪多少（做厚度）。用 em，字缩小时描边跟着细 */
const ring = (c, r, n, dy = 0) => Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2; return `${(Math.cos(a) * r).toFixed(3)}em ${(Math.sin(a) * r + dy).toFixed(3)}em 0 ${c}`; }).join(',');
/** 花字：fill 字色，ink 黑边，out 外圈色边（不写就只有黑边），k 粗细倍数 */
const hua = (fill, ink, out, k = 1) => `color:${fill};font-weight:900;text-shadow:${ring(ink, 0.065 * k, 20)}${out ? `,${ring(out, 0.125 * k, 36)},${ring(ink, 0.125 * k, 24, 0.055 * k)}` : `,${ring(ink, 0.065 * k, 16, 0.05 * k)}`}`;
/** 爆炸贴的轮廓：n 个角，k 内圈比例 */
const boom = (w, h, n, k, seed = 1, pad = 10) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? k : 0.86 + 0.14 * rnd(i + seed); return `${(w / 2 + (w / 2 - pad) * r * Math.cos(a)).toFixed(1)},${(h / 2 + (h / 2 - pad) * r * Math.sin(a)).toFixed(1)}`; }).join(' ');
const burst = (C, w, h, n, k, fill, seed, sw = 7) => `<polygon points='${boom(w, h, n, k, seed, sw + 3)}' fill='${fill}' stroke='${C.ink}' stroke-width='${sw}' stroke-linejoin='round'/>`;
const seam = (C) => `outline:2px solid ${C.ink};outline-offset:-1px`; // 歪着放时，黑边和硬影子之间会漏一条缝，盖住它
/** 斜色块当底：放在伪元素里，字本身不斜 */
const slab = (C, fill, o = {}) => `content:'';position:absolute;inset:${o.in || '0'};z-index:${o.z || -1};transform:skewX(${o.k ?? -9}deg);background:${fill};border:${o.b ?? 6}px solid ${C.ink};${seam(C)};box-shadow:${o.s ?? 7}px ${(o.s ?? 7) + 1}px 0 ${C.ink}`;
const tag = (C, bg, fg, o = {}) => `background:${bg};color:${fg};border:${o.b ?? 5}px solid ${C.ink};border-radius:${o.r ?? 12}px;${seam(C)};box-shadow:${o.s ?? 5}px ${(o.s ?? 5) + 1}px 0 ${C.ink}`;

// ---------- 贴纸 ----------
const pic = (cls, x, y, w, vb, r, s) => `<svg class="${cls}" style="position:absolute;left:${x}px;top:${y}px;overflow:visible;transform:rotate(${r}deg)" width="${w}" viewBox="${vb}">${s}</svg>`;
/** 贴纸：外面一圈白边、一圈黑线 */
const cut = (C, d, fill, w = 5) => `<g stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="${C.ink}" stroke="${C.ink}" stroke-width="${w * 5}"/><path d="${d}" fill="#fff" stroke="#fff" stroke-width="${w * 3.2}"/><path d="${d}" fill="${fill}" stroke="${C.ink}" stroke-width="${w}"/></g>`;
const BOLT = 'M62 4 L14 66 H46 L34 116 L90 46 H56 L74 4Z', STAR = 'M60 6 L76 42 L114 46 L86 72 L94 110 L60 90 L26 110 L34 72 L6 46 L44 42Z', HEART = 'M60 106 C4 66 10 16 40 14 Q56 14 60 34 Q64 14 80 14 C110 16 116 66 60 106Z';
const bolt = (C, x, y, w, r, c = C.main2, cls = 'vr-st') => pic(cls, x, y, w, '0 0 104 120', r, cut(C, BOLT, c));
const star = (C, x, y, w, r, c = '#fff', cls = 'vr-st') => pic(cls, x, y, w, '0 0 120 120', r, cut(C, STAR, c));
const heart = (C, x, y, w, r, c = C.main, cls = 'vr-st') => pic(cls, x, y, w, '0 0 120 120', r, cut(C, HEART, c));
/** 没有小人时站在右下角的墨镜星星 */
const buddy = (C, ip, S, x, y, w) => (ip ? '' : pic('vr-bud', x, y, w, '0 0 400 400', 0, `<g stroke="${C.ink}" stroke-linejoin="round" stroke-linecap="round">
  <polygon points="${boom(400, 400, 18, 0.84, 3)}" fill="${C.main2}" stroke-width="9"/>
  <path d="M200 48 L246 142 L350 156 L274 228 L294 332 L200 282 L106 332 L126 228 L50 156 L154 142Z" fill="#fff" stroke-width="50"/><path d="M200 48 L246 142 L350 156 L274 228 L294 332 L200 282 L106 332 L126 228 L50 156 L154 142Z" fill="#fff" stroke="#fff" stroke-width="30"/>
  <path d="M200 48 L246 142 L350 156 L274 228 L294 332 L200 282 L106 332 L126 228 L50 156 L154 142Z" fill="${C.paper}" stroke-width="10"/>
  <path d="M118 166 H282 L274 200 Q268 218 246 218 Q222 218 212 184 H188 Q178 218 154 218 Q132 218 126 200Z" fill="${C.ink}" stroke-width="6"/><path d="M140 178 L156 204 M226 178 L242 204" stroke="#fff" stroke-width="7"/>
  <path d="M168 240 Q200 276 232 240Z" fill="${C.main}" stroke-width="7"/></g>`));
/** 越往外越小的波点（右上、左下两角） */
const half = (C, x, y, n, sx, sy) => { let o = ''; for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) o += `<circle cx="${(i * 30 + (j % 2) * 15) * sx}" cy="${j * 27 * sy}" r="${(12 * (1 - (i + j) / n)).toFixed(1)}"/>`; return `<svg style="position:absolute;left:${x}px;top:${y}px;overflow:visible" width="1" height="1" fill="${C.main}">${o}</svg>`; };
const back = (C, at) => `${rays('rgba(255,255,255,.34)', 6, at)},${C.paper}`;

// ---------- 版面 ----------
const ipbox = (S) => (S.side ? { l: 1498, t: 650, w: 374 } : { l: 1640, t: 770, w: 268 });
const narrow = (x) => x.PW < 1000; // 竖屏录像很窄，字幕条单独撑宽
const bar = (x) => { const w = narrow(x) ? 1330 : x.PW - 8, cx = x.PX + x.PW / 2; return { l: Math.round(Math.min(Math.max(cx - w / 2, x.S.side && x.flip ? 520 : 40), x.S.side && !x.flip ? 1440 - w : 1880 - w)), t: x.CAPY - 18, w }; };
/** 画面偏窄时，铺满后两边有空，底下的装饰会从旁边露出来：改放到 #over（会自动淡出），中间按画面框挖空。g 框外留多宽，r 圆角 */
const holed = (x, s, g, r) => { const a = x.PX - g, b = x.PY - g, w = x.PW + g * 2, h = x.PH + g * 2; return `<div style="position:absolute;inset:0;clip-path:path(evenodd,'M0 0H1920V1080H0Z M${a + r} ${b}H${a + w - r}A${r} ${r} 0 0 1 ${a + w} ${b + r}V${b + h - r}A${r} ${r} 0 0 1 ${a + w - r} ${b + h}H${a + r}A${r} ${r} 0 0 1 ${a} ${b + h - r}V${b + r}A${r} ${r} 0 0 1 ${a + r} ${b}Z')">${s}</div>`; };
const slim = (x) => x.PW / x.PH < 1.7;
const cardW = (x) => Math.min(1080, x.PW - 120);

export default {
  id: 'variety', name: '综艺花字', tag: '热闹贴纸',
  colors: { main: '#FF2E5F', main2: '#1CC3F2', deep: '#7A35F0', ink: '#1B1036', paper: '#FFD61F' },
  ip: 'catboy', sfx: 'toon', music: '内置',
  fonts: [['KuaiLe', 'ZCOOLKuaiLe.ttf', 400]],
  geo: ({ aspect, side }) => {
    let PW = side ? 1356 : 1440, PH = Math.round(PW / aspect); if (PH > 812) { PH = 812; PW = Math.round(812 * aspect); }
    const PY = Math.round((1080 - PH - 158) * 0.42) + 14;
    return { PX: Math.round((side ? 740 : 880) - PW / 2), PY, PW, PH, CAPY: PY + PH + 52 };
  },
  size: (x) => ({ cap: [bar(x).w - 190, x.S.captionSize * 1.08], ouh: [900, 92], cht: [330, 56], chs: [330, 30, 16], kt: [306, 66, 24], trt: narrow(x) ? [(x.PW - 70) * 1.7, 110] : [x.PW - 190, 138], pa: narrow(x) ? [(cardW(x) - 60) * 1.7, 80] : [cardW(x) - 130, 134], title: [1270, 158], hl: [1230, 142], big: [1230, 190] }),

  stage: (x) => {
    const { C, PX, PY, PW, PH, S, ip } = x, at = `${PX + PW / 2}px ${PY + PH / 2}px`;
    const block = (c, r, dx, dy) => `<i style="position:absolute;left:${PX - 8 + dx}px;top:${PY - 8 + dy}px;width:${PW + 16}px;height:${PH + 16}px;background:${c};border:6px solid ${C.ink};transform:rotate(${r}deg)"></i>`, blocks = block(C.main2, -1.7, -6, 4) + block(C.main, 1.3, 8, 6);
    return {
      css: `#bg{background:${back(C, at)}}
    #panel{border-radius:10px;box-shadow:0 0 0 7px #fff,0 0 0 14px ${C.ink}}`,
      under: half(C, 1920, 0, 9, -1, 1) + half(C, 0, 1080, 9, 1, -1) + (slim(x) ? '' : blocks) + (S.side ? buddy(C, ip, S, x.flip ? 60 : 1500, 660, 360) : buddy(C, ip, S, 1662, 800, 236)),
      over: (slim(x) ? holed(x, blocks, 14, 24) : '') + (x.flip ? bolt(C, PX + PW - 22, PY - 46, 78, 14) + star(C, PX - 46, PY + PH - 44, 78, -14, C.paper) : bolt(C, PX - 58, PY - 46, 78, -16) + star(C, PX + PW - 34, PY + PH - 44, 78, 14, C.paper)),
    };
  },

  css: {
    // 字幕：深色斜条垫底，两头各插两片色块；重点词是黄的，冒出来时跳一下
    captions: (x) => { const { C } = x, b = bar(x); return `#vr-bar{position:absolute;left:${b.l}px;top:${b.t}px;width:${b.w}px;height:104px;transform:skewX(-14deg);background:linear-gradient(90deg,${C.main} 0 22px,#fff 22px 30px,${C.main2} 30px 52px,transparent 52px calc(100% - 52px),${C.main2} calc(100% - 52px) calc(100% - 30px),#fff calc(100% - 30px) calc(100% - 22px),${C.main} calc(100% - 22px)),${C.ink};box-shadow:8px 9px 0 ${C.ink}40}
    .cg{left:${b.l}px;width:${b.w}px}
    .cg span{font-size:${Math.round(x.S.captionSize * 1.08)}px;font-weight:900;color:#fff}
    .cg em{display:inline-block;color:${C.paper};margin:0 3px}
    .cg.fs span{background:${C.ink};padding:9px 36px 12px;border-radius:14px;border:5px solid #fff;box-shadow:0 0 0 4px ${C.ink},7px 10px 0 4px ${C.ink}66}`; },

    side: ({ C, SX }) => `#side-chbox{left:${SX + 4}px;top:44px;width:396px;height:200px;background:none;border-radius:0;box-shadow:none;overflow:visible}
    #side-chbox:after{display:none}
    .ch{padding:0;color:${C.ink}}
    .chn{display:inline-block;position:relative;z-index:1;margin-left:6px;height:44px;line-height:42px;padding:0 20px;font:400 27px/42px ${KL};letter-spacing:1px;opacity:1;color:#fff;background:${C.ink};border-radius:8px;transform:rotate(-2deg)} .chn i{color:${C.paper};opacity:1}
    .cht{position:relative;margin:-6px 0 0;height:96px;line-height:92px;padding-left:28px;letter-spacing:1px;${hua('#fff', C.ink)}}
    .cht:before{${slab(C, `${dots('rgba(255,255,255,.2)', 4, 22)},${C.main}`, { in: '0 6px 0 6px' })};transform:skewX(-7deg) rotate(-1.4deg)}
    .chs{position:relative;display:inline-block;margin:10px 0 0 16px;padding:0 20px;height:48px;line-height:40px;font-weight:900;opacity:1;${tag(C, '#fff', C.ink, { b: 4, s: 4, r: 8 })}} .chs:empty{display:none}
    .dots{left:auto;right:4px;top:15px;bottom:auto;gap:5px;transform:skewX(-14deg)} .dots b{height:16px;max-width:12px;border-radius:0;border:3px solid ${C.ink};background:#fff} .dots b.done{background:${C.main2}} .dots b.cur{background:${C.main};width:28px;max-width:28px}
    #side-kbox{left:${SX + 10}px;top:284px;width:384px;height:292px}
    .kc{--n:${C.main2};background:none;border:0;border-radius:0;box-shadow:none;padding:0} .kc:nth-child(3n+2){--n:${C.deep}} .kc:nth-child(3n){--n:${C.main}}
    .kc:before{content:'';position:absolute;inset:0;z-index:-2;${tag(C, '#fff', C.ink, { b: 6, s: 8, r: 28 })}}
    .kc:after{content:'';position:absolute;left:16px;right:16px;top:16px;height:142px;z-index:-1;border-radius:15px;background:${dots('rgba(255,255,255,.22)', 5, 26)},var(--n)}
    .kc:not(:has(.ks)):after{height:auto;bottom:16px}
    .kic{position:absolute;left:-34px;top:-40px;width:124px;height:124px;border-radius:0;box-shadow:none;color:${C.ink};background:${url(124, 124, burst(C, 124, 124, 12, 0.78, C.paper, 5, 6))}} .kic svg{width:50px;height:50px;stroke-width:2.8}
    .klab{right:26px;top:-22px;height:44px;padding:0 18px;border-radius:8px;background:${C.ink};color:#fff;font:400 25px/43px ${KL};letter-spacing:3px;opacity:1;transform:rotate(3deg)}
    .kt{margin:0 16px;padding-top:42px;height:158px;line-height:104px;text-align:center;letter-spacing:1px;${hua('#fff', C.ink)}} .kc:not(:has(.ks)) .kt{padding-top:80px}
    .ks{display:flex;align-items:center;justify-content:center;text-align:center;text-wrap:balance;margin:0 22px;height:122px;font-size:29px;line-height:1.28;font-weight:800;color:${C.ink}}`,

    pops: (x) => { const { C, PW } = x, w = cardW(x), k = PW < 1000 ? 0.8 : 1; return `.tr,.pp{border-radius:10px}
    .wipe{inset:0 -48%;background:${rays('rgba(255,255,255,.13)', 7)},${C.main}}
    .wipe:before,.wipe:after{content:'';position:absolute;top:0;bottom:0;width:36%;background:linear-gradient(90deg,${C.paper} 0 34%,transparent 34% 40%,${C.main2} 40% 66%,transparent 66% 72%,${C.deep} 72% 88%,transparent 88% 93%,${C.ink} 93%)}
    #root .tr.fs{height:930px} .tr.fs .wipe{border-bottom:10px solid ${C.ink}} /* 铺满时换章，底下留出字幕 */
    .wipe:before{left:100%;transform:translateX(var(--g,0%))} .wipe:after{right:100%;transform:translateX(var(--h,0%)) scaleX(-1);inset:0 100% 0 auto}
    .trn{width:${Math.round(236 * k)}px;height:${Math.round(236 * k)}px;line-height:${Math.round(228 * k)}px;font-size:${Math.round(112 * k)}px;text-align:center;letter-spacing:-2px;opacity:1;margin-bottom:${Math.round(-26 * k)}px;background:${url(236, 236, burst(C, 236, 236, 16, 0.8, C.paper, 2, 8))} 0 0/100% 100%;${hua(C.main, C.ink)}}
    .trt{position:relative;margin:0;line-height:1.3;letter-spacing:4px;${hua('#fff', C.ink, C.main2)}}
    .trs{position:relative;margin-top:26px;font-size:${Math.min(46, Math.floor(PW / 15))}px;font-weight:900;opacity:1;padding:6px 34px 9px;${tag(C, C.paper, C.ink, { b: 6, s: 7, r: 12 })}}
    .dim{background:${rays('rgba(255,255,255,.16)', 5)},${C.ink}c4} .fs .dim{-webkit-mask:linear-gradient(#000 74%,transparent 81%);mask:linear-gradient(#000 74%,transparent 81%)}
    .pcard{width:${w}px;margin-left:-${w / 2}px;height:360px;margin-top:-190px;border:0;border-radius:0;background:none;box-shadow:none}
    .pcard:before{content:'';position:absolute;left:${-Math.round(w * 0.02)}px;top:-120px;width:${Math.round(w * 1.04)}px;height:600px;z-index:-2;background:${url(Math.round(w * 1.04), 600, burst(C, Math.round(w * 1.04), 600, 22, 0.8, C.paper, 7, 9))}}
    .pcard:after{${slab(C, `${dots('rgba(255,255,255,.16)', 6, 32)},${C.main}`, { in: '34px 0 84px', b: 9, s: 11, k: -8 })}}
    .pa{margin-top:-62px;line-height:1.2;letter-spacing:3px;${hua(C.paper, C.ink, '#fff')}}
    ${narrow(x) ? `.trt,.trs,.pa,.pb{white-space:normal;text-align:center;text-wrap:balance;max-width:${PW - 40}px} .trt,.pa{letter-spacing:1px}` : ''}
    .pb{position:absolute;bottom:6px;font-size:${narrow(x) ? 27 : 46}px;font-weight:900;margin:0;padding:${narrow(x) ? '6px 18px 8px' : '8px 34px 11px'};${tag(C, '#fff', C.ink, { b: 6, s: 7, r: 12 })}}`; },

    // 小人站在爆炸贴前面
    ip: ({ C, S }) => { const p = ipbox(S), h = Math.round(p.w * 1.15); return `#ip-wrap{z-index:0;left:${p.l}px;top:${p.t}px;width:${p.w}px;height:${h}px} #ip-wrap svg{width:100%;height:100%}
    #ip-wrap:before{content:'';position:absolute;z-index:-1;left:${-p.w * 0.075}px;top:${p.w * 0.04}px;width:${p.w * 1.15}px;height:${p.w * 1.15}px;background:${url(420, 420, burst(C, 420, 420, 18, 0.84, C.main2, 3, 9) + `<g fill='#fff' fill-opacity='.35'>${Array.from({ length: 60 }, (_, k) => { const a = k * 2.4, r = 18.5 * Math.sqrt(k); return `<circle cx='${(210 + r * Math.cos(a)).toFixed(0)}' cy='${(210 + r * Math.sin(a)).toFixed(0)}' r='4.5'/>`; }).join('')}</g>`)} 0 0/100% 100%}
    .bub{right:${1920 - p.l - p.w * 0.84}px;top:${p.t - 74}px;transform-origin:60% 120%}
    .bub span{min-width:180px;text-align:center;font:400 38px/1.2 ${KL};-webkit-text-stroke:1px;padding:10px 28px 12px;border-radius:20px;${tag(C, '#fff', C.ink, { b: 6, s: 6, r: 20 })}}
    .bub:after{right:86px;bottom:-14px;width:24px;height:24px;border-width:6px;border-color:${C.ink};transform:rotate(45deg)}`; },

    intro: ({ C, PX, PY, PW, PH }) => `#in-bg{background:${back(C, '720px 500px')}} #in-bg:after{display:none}
    #vr-band{position:absolute;left:-160px;top:350px;width:1760px;height:300px;transform:rotate(-4deg);background:${dots('rgba(255,255,255,.18)', 7, 36)},${C.main};border:10px solid ${C.ink};box-shadow:0 0 0 12px #fff,0 0 0 20px ${C.ink},24px 30px 0 20px ${C.ink}33}
    #in-tag{left:70px;top:56px;font:400 38px/54px ${KL};letter-spacing:2px;padding:3px 30px 5px;transform:rotate(-3deg);${tag(C, '#fff', C.ink, { b: 6, s: 6, r: 14 })}}
    #in-q{left:92px;width:auto;top:232px;font:400 46px/64px ${KL};letter-spacing:3px;color:${C.paper};background:${C.ink};border-radius:12px;padding:6px 34px 8px;rotate:-4deg}
    #in-q:empty,#in-title .a:empty,#in-title .d:empty{display:none}
    .hl{left:0;width:1440px;top:380px;height:240px;rotate:-4deg}
    .hl span{letter-spacing:4px;${hua('#fff', C.ink, C.main2)}} .hl em{color:${C.paper};margin:0 .07em} .hl.big span{color:${C.paper};${hua(C.paper, C.ink, '#fff')}} .hl.big em{color:#fff}
    #in-title{left:0;width:1440px;top:0;height:1000px;justify-content:center;color:${C.ink};rotate:-4deg}
    #in-title .a{font-size:46px;font-weight:900;letter-spacing:3px;opacity:1;color:#fff;background:${C.ink};border-radius:12px;padding:8px 34px 11px;margin-bottom:16px}
    #in-title .b{margin:0;line-height:240px;letter-spacing:4px;${hua('#fff', C.ink, C.main2)}}
    #in-title .c{gap:26px;margin-top:22px;min-height:72px} #in-title .c i{font-size:40px;font-weight:900;letter-spacing:1px;padding:7px 28px 10px;${tag(C, '#fff', C.ink, { b: 6, s: 6, r: 14 })}} #in-title .c i:nth-child(3n+2){background:${C.main2}} #in-title .c i:nth-child(3n){background:${C.deep};color:#fff}
    #in-title .d{position:absolute;left:auto;right:150px;top:792px;margin:0;font:400 36px/1.2 ${KL};-webkit-text-stroke:1px;opacity:1;letter-spacing:2px}
    #in-wipe{inset:0 -50%;background:${C.paper}}
    #in-wipe:after{content:'';position:absolute;left:25%;width:50%;top:0;bottom:0;transform:skewX(16deg);background:${back(C, `${PX + PW / 2}px ${PY + PH / 2}px`)}}
    #in-wipe:before{content:'';position:absolute;left:100%;top:0;bottom:0;width:30%;background:linear-gradient(90deg,${C.ink} 0 8%,${C.main} 8% 44%,#fff 44% 52%,${C.main2} 52% 78%,transparent 78% 86%,${C.deep} 86%)}`,

    outro: ({ C }) => `#ou-bg{background:${rays('rgba(255,255,255,.2)', 6, '640px 540px')},${C.main2}}
    #ou-h{left:112px;top:46px;z-index:1;line-height:112px;padding:0 54px 0 44px;letter-spacing:4px;white-space:nowrap;${hua(C.paper, C.ink, '#fff')}}
    #ou-h:before{${slab(C, C.main, { b: 8, s: 9 })}}
    #ou-list{counter-reset:n;left:104px;top:206px;width:1290px;height:650px;gap:20px;justify-content:center}
    .row{counter-increment:n;position:relative;flex:1;max-height:176px;width:1290px;gap:0;padding:0 34px 0 0;${tag(C, '#fff', C.ink, { b: 7, s: 8, r: 24 })};--c:${C.main}} .row:nth-child(4n+2){--c:${C.deep}} .row:nth-child(4n+3){--c:${C.main2}} .row:nth-child(4n){--c:${C.paper}}
    .row:before{content:counter(n);align-self:stretch;flex:none;width:132px;margin-right:34px;display:flex;align-items:center;justify-content:center;border-right:7px solid ${C.ink};border-radius:16px 0 0 16px;background:${dots('rgba(255,255,255,.25)', 5, 26)},var(--c);font-size:88px;line-height:1;${hua('#fff', C.ink)}}
    .ric{order:9;margin-left:auto;width:112px;height:112px;border-radius:0;color:${C.ink};background:${url(112, 112, burst(C, 112, 112, 12, 0.8, C.paper, 5, 6))}} .ric svg{width:46px;height:46px;stroke-width:2.8}
    .ra{font-size:52px;line-height:1.25;white-space:nowrap} .rb{font-size:33px;line-height:1.3;font-weight:700;margin-top:0;color:${C.ink}} .rb:empty{display:none}
    #ou-task{left:118px;top:900px;font-size:44px;font-weight:900;letter-spacing:1px;padding:0 44px;line-height:88px;border-radius:0;background:none;color:${C.paper};white-space:nowrap} #ou-task:before{${slab(C, C.ink, { b: 0, s: 0 })}}
    #ou-end{left:1460px;width:410px;top:300px;text-align:center;word-break:keep-all;overflow-wrap:anywhere;font-size:54px;line-height:1.3;letter-spacing:1px;padding:40px 10px 46px;${hua('#fff', C.ink)}}
    #ou-end:before{${slab(C, `${dots('rgba(255,255,255,.2)', 5, 28)},${C.deep}`, { b: 8, s: 9 })}} #ou-end:empty{display:none}`,
  },

  html: {
    captions: () => '<div id="vr-bar"></div>',
    intro: ({ C, ip, S }) => `${half(C, 1920, 0, 13, -1, 1)}${half(C, 0, 1080, 13, 1, -1)}<div id="vr-band"></div>${buddy(C, ip, S, 1500, 650, 370)}${star(C, 1560, 170, 150, 12, C.main2)}${bolt(C, 1742, 330, 116, 14, '#fff')}${heart(C, 640, 800, 92, -14, C.main2)}${bolt(C, 86, 806, 100, -18, C.main2)}`,
    outro: ({ C, ip, S }) => `${half(C, 1920, 0, 11, -1, 1)}${buddy(C, ip, S, 1500, 650, 370)}${star(C, 1500, 96, 124, -10, C.paper)}${bolt(C, 1720, 120, 96, 14, '#fff')}`,
  },

  motion: {
    // 字幕：从下面弹上来，先扁后圆；重点词再跳一下
    cap: (tl, el, s) => {
      tl.set(el, { opacity: 1 }, s);
      tl.fromTo(el, { y: 14, scaleX: 1.05, scaleY: 0.72 }, { y: 0, scaleX: 1, scaleY: 1, duration: 0.2, ease: 'back.out(2.4)' }, s);
      if (document.querySelector(el + ' em')) { tl.fromTo(el + ' em', { scale: 1, y: 0 }, { scale: 1.16, y: -7, duration: 0.11, ease: 'power2.out' }, s + 0.16); tl.to(el + ' em', { scale: 1, y: 0, duration: 0.3, ease: 'back.out(3)' }, s + 0.27); }
    },
    // 章节：色块从侧面甩进来刹车，副题弹出来
    ch: (tl, el, s) => {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.06 }, s);
      tl.fromTo(el + ' .cht', { x: 460, skewX: 24, scaleX: 1.2 }, { x: 0, skewX: 0, scaleX: 1, duration: 0.5, ease: 'back.out(1.5)' }, s);
      tl.fromTo(el + ' .chn', { scale: 0, rotation: 14 }, { scale: 1, rotation: -2, duration: 0.36, ease: 'back.out(2.6)' }, s + 0.22);
      tl.fromTo(el + ' .chs', { scaleX: 0, scaleY: 1.5 }, { scaleX: 1, scaleY: 1, duration: 0.36, ease: 'back.out(2.2)' }, s + 0.34);
    },
    // 字卡：贴纸从上面掉下来，落地压扁、弹回，一张往左歪一张往右歪；爆炸贴转着贴上角
    card: (tl, el, s) => {
      const r = +el.split('-').pop() % 2 ? 2 : -2.4;
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.05 }, s);
      tl.fromTo(el, { y: -150, rotation: r * 4, scaleX: 0.86, scaleY: 1.16, transformOrigin: '50% 100%' }, { y: 0, rotation: r, duration: 0.2, ease: 'power2.in' }, s);
      tl.to(el, { scaleX: 1.12, scaleY: 0.8, duration: 0.08, ease: 'power2.out' }, s + 0.2);
      tl.to(el, { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'elastic.out(1.1,0.42)' }, s + 0.28);
      tl.fromTo(el + ' .kic', { scale: 0, rotation: -140 }, { scale: 1, rotation: -8, duration: 0.42, ease: 'back.out(2.4)' }, s + 0.3);
      tl.fromTo(el + ' .klab', { scale: 0 }, { scale: 1, duration: 0.3, ease: 'back.out(2.6)' }, s + 0.4);
    },
    // 转场：几道斜色块抢先飞过，主色块跟上盖满；标题砸下来压扁弹开；最后整排往右飞走
    trans: (tl, el, s) => {
      const w = el + ' .wipe', c = el + ' .trc', t = c + ' .trt';
      tl.fromTo(w, { xPercent: -122, skewX: -16 }, { xPercent: 0, skewX: -16, duration: 0.46, ease: 'power2.inOut' }, s);
      tl.fromTo(w, { '--g': '0%' }, { '--g': '90%', duration: 0.4, ease: 'power1.in' }, s);
      tl.set(c, { x: 0 }, s);
      tl.fromTo(c + ' .trn', { opacity: 0 }, { opacity: 1, duration: 0.05 }, s + 0.34);
      tl.fromTo(c + ' .trn', { scale: 0, rotation: -200 }, { scale: 1, rotation: -10, duration: 0.5, ease: 'back.out(1.9)' }, s + 0.34);
      tl.fromTo(t, { opacity: 0 }, { opacity: 1, duration: 0.05 }, s + 0.42);
      tl.fromTo(t, { scaleX: 2.4, scaleY: 2.4, rotation: 5 }, { scaleX: 1, scaleY: 1, rotation: -3, duration: 0.2, ease: 'power3.in' }, s + 0.42);
      tl.to(t, { scaleX: 1.1, scaleY: 0.78, duration: 0.07, ease: 'power2.out' }, s + 0.62);
      tl.to(t, { scaleX: 1, scaleY: 1, duration: 0.6, ease: 'elastic.out(1.1,0.4)' }, s + 0.69);
      tl.fromTo(c + ' .trs', { opacity: 0, scaleX: 0.2, scaleY: 1.6 }, { opacity: 1, scaleX: 1, scaleY: 1, rotation: -3, duration: 0.4, ease: 'back.out(2.2)' }, s + 0.82);
      tl.to(c + ' .trn', { rotation: 4, duration: 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' }, s + 1.2);
      tl.to(c, { x: 1900, duration: 0.42, ease: 'power2.in' }, s + 2.28);
      tl.fromTo(w, { '--h': '0%' }, { '--h': '-90%', duration: 0.46, ease: 'power1.out' }, s + 2.36);
      tl.to(w, { xPercent: 122, duration: 0.48, ease: 'power2.inOut' }, s + 2.35);
    },
    // 金句：放射线冲开，大字报砸在屏幕上，整块抖几下；说明条弹出来
    pop: (tl, el, s) => {
      const c = el + ' .pcard', q = [[-20, 12], [17, -10], [-13, 7], [9, -5], [-5, 3], [3, -1], [0, 0]];
      tl.fromTo(el + ' .dim', { opacity: 0 }, { opacity: 1, duration: 0.12 }, s);
      tl.fromTo(el + ' .dim', { scale: 1.7, rotation: -6 }, { scale: 1.25, rotation: 0, duration: 2.6, ease: 'power3.out' }, s);
      tl.fromTo(c, { opacity: 0 }, { opacity: 1, duration: 0.05 }, s);
      tl.fromTo(c, { scaleX: 2.6, scaleY: 2.6, rotation: 8 }, { scaleX: 1, scaleY: 1, rotation: -3, duration: 0.2, ease: 'power3.in' }, s);
      tl.to(c, { scaleX: 1.08, scaleY: 0.84, duration: 0.07, ease: 'power2.out' }, s + 0.2);
      tl.to(c, { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'elastic.out(1.1,0.42)' }, s + 0.27);
      tl.set(c, { x: 0, y: 0 }, s);
      q.forEach(([x, y], k) => tl.to(c, { x, y, duration: 0.045, ease: 'none' }, s + 0.2 + k * 0.045));
      tl.fromTo(el + ' .pb', { opacity: 0, scaleX: 0.2, scaleY: 1.6 }, { opacity: 1, scaleX: 1, scaleY: 1, duration: 0.38, ease: 'back.out(2.4)' }, s + 0.42);
      tl.to(el + ' .pa', { scale: 1.05, duration: 0.14, yoyo: true, repeat: 1, ease: 'sine.inOut' }, s + 1.2);
    },
    bub: (tl, el, s) => {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.05 }, s);
      tl.fromTo(el, { scaleX: 0.3, scaleY: 0.1, rotation: 10 }, { scaleX: 1, scaleY: 1, rotation: -3, y: 0, duration: 0.6, ease: 'elastic.out(1.1,0.45)' }, s);
    },
    // 片头钩子：横幅先拉过来，字砸在横幅上；最重的一句砸完连横幅一起抖
    hook: (tl, el, s, e, big) => {
      if (el === '#hk-0') tl.fromTo('#vr-band', { x: -1900 }, { x: 0, duration: 0.4, ease: 'back.out(1.1)' }, Math.max(0, s - 0.4));
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.05 }, s);
      tl.fromTo(el, { scaleX: big ? 2.6 : 1.5, scaleY: big ? 2.6 : 1.5 }, { scaleX: 1, scaleY: 1, duration: big ? 0.2 : 0.14, ease: 'power3.in' }, s);
      const t = s + (big ? 0.2 : 0.14);
      tl.to(el, { scaleX: big ? 1.1 : 1.05, scaleY: big ? 0.8 : 0.9, duration: 0.07, ease: 'power2.out' }, t);
      tl.to(el, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1.1,0.42)' }, t + 0.07);
      if (big) [[-16, 10], [14, -9], [-10, 6], [7, -4], [-3, 2], [0, 0]].forEach(([x, y], k) => tl.to([el, '#vr-band'], { x, y, duration: 0.045, ease: 'none' }, t + k * 0.045));
    },
    // 片头标题：横幅撑高，标题砸上去，标签一张张蹦出来，旁边的贴纸跟着跳；最后斜色块飞过
    title: (tl, s, end) => {
      const b = '#in-title .b', st = 'svg.vr-st';
      if (!document.querySelector('.hl')) tl.fromTo('#vr-band', { x: -1900 }, { x: 0, duration: 0.4, ease: 'back.out(1.1)' }, Math.max(0, s - 0.4));
      tl.fromTo('#vr-band', { scaleY: 1 }, { scaleY: 1.12, duration: 0.4, ease: 'back.out(3)' }, s + 0.1);
      tl.fromTo('#in-title .a', { opacity: 0, x: -500 }, { opacity: 1, x: 0, duration: 0.36, ease: 'back.out(1.5)' }, s);
      tl.fromTo(b, { opacity: 0 }, { opacity: 1, duration: 0.05 }, s + 0.15);
      tl.fromTo(b, { scaleX: 2.4, scaleY: 2.4 }, { scaleX: 1, scaleY: 1, duration: 0.2, ease: 'power3.in' }, s + 0.15);
      tl.to(b, { scaleX: 1.08, scaleY: 0.8, duration: 0.07, ease: 'power2.out' }, s + 0.35);
      tl.to(b, { scaleX: 1, scaleY: 1, duration: 0.6, ease: 'elastic.out(1.1,0.4)' }, s + 0.42);
      if (document.querySelector('#in-title .c i')) tl.fromTo('#in-title .c i', { opacity: 0, scaleX: 0.2, scaleY: 1.7, y: 40, rotation: (k) => (k % 2 ? 8 : -8) }, { opacity: 1, scaleX: 1, scaleY: 1, y: 0, rotation: (k) => (k % 2 ? 2 : -1), duration: 0.42, stagger: 0.13, ease: 'back.out(2.3)' }, s + 0.7);
      tl.fromTo('#in-title .d', { opacity: 0 }, { opacity: 1, duration: 0.3 }, s + 1.2);
      tl.to(st, { y: -34, scaleY: 1.12, duration: 0.16, stagger: 0.08, yoyo: true, repeat: 1, ease: 'power2.out' }, s + 0.4);
      tl.fromTo('#in-wipe', { xPercent: -130, skewX: -16 }, { xPercent: 0, skewX: -16, duration: 0.5, ease: 'power2.inOut' }, end - 0.5);
    },
    // 片尾：标题砸下来，要点一条条从左边甩进来，图标贴纸盖章
    outro: (tl, n) => {
      tl.fromTo('#ou-h', { opacity: 0 }, { opacity: 1, duration: 0.05 }, 0.3);
      tl.fromTo('#ou-h', { scaleX: 2.2, scaleY: 2.2, rotation: 4 }, { scaleX: 1, scaleY: 1, rotation: -2, duration: 0.2, ease: 'power3.in' }, 0.3);
      tl.to('#ou-h', { scaleX: 1.08, scaleY: 0.82, duration: 0.07, ease: 'power2.out' }, 0.5);
      tl.to('#ou-h', { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'elastic.out(1.1,0.42)' }, 0.57);
      for (let k = 0; k < n; k++) {
        const r = '#ou-r' + k, t = 0.9 + k * 0.7;
        tl.fromTo(r, { opacity: 0 }, { opacity: 1, duration: 0.05 }, t);
        tl.fromTo(r, { x: -1500, skewX: 14, rotation: 0 }, { x: 0, skewX: 0, rotation: k % 2 ? 0.5 : -0.6, duration: 0.46, ease: 'back.out(1.25)' }, t);
        tl.fromTo(r + ' .ric', { scale: 0, rotation: -120 }, { scale: 1, rotation: k % 2 ? 6 : -6, duration: 0.4, ease: 'back.out(2.6)' }, t + 0.3);
      }
      tl.fromTo('#ou-task', { opacity: 0, scaleX: 0.2, scaleY: 1.5 }, { opacity: 1, scaleX: 1, scaleY: 1, rotation: -1, duration: 0.42, ease: 'back.out(1.9)' }, 4.2);
      tl.fromTo('#ou-end', { opacity: 0, scale: 0, rotation: 24 }, { opacity: 1, scale: 1, rotation: 5, duration: 0.6, ease: 'elastic.out(1.1,0.5)' }, 5.0);
      tl.to('svg.vr-st', { y: -30, scaleY: 1.12, duration: 0.16, stagger: 0.08, yoyo: true, repeat: 1, ease: 'power2.out' }, 5.1);
    },
  },
};
