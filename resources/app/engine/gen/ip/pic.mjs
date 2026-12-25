// 用自己的图片当小人。who = { shape: 'cut' 抠好的 | 'round' 圆形头像, poses: { main: { f 文件名, w, h }, talk: { f, w, h, dx?, dy? }, … } }
// dx、dy：和主图是同一张画布画出来的，记它比主图偏多少，换图时身体不会跳
// 画布和内置的帽帽一样是 400×460，动作在 rig-pic.js；封面用 still 摆一个姿势
export const SLOTS = { main: '主图', talk: '张嘴', point: '指画面', surprise: '惊讶', think: '思考', happy: '开心' };
const PIC = { point: 'point', surprise: 'surprise', think: 'think', happy: 'happy', wave: 'happy' }; // 哪个动作换哪张图，没放就用主图
/** 这张图放在画布哪里：抠好的脚踩底边，圆形头像铺满圆 */
function place(who, k) {
  if (who.shape === 'round') return [30, 106, 340, 340];
  const m = who.poses.main, q = who.poses[k], s = Math.min(330 / m.w, 400 / m.h), same = k !== 'main' && q.dx !== undefined; let r = same ? s : Math.min(330 / q.w, 400 / q.h), cx = 200, by = 456;
  if (same) { cx += (q.dx + (q.w - m.w) / 2) * r; by += (q.dy + q.h - m.h) * r; r = Math.min(r, 380 / q.w, 440 / q.h); } // 举手的图会高出一截，太大就缩一点
  return [cx - (q.w * r) / 2, by - q.h * r, q.w * r, q.h * r].map((v) => +v.toFixed(1));
}
const img = (who, k, url, more) => { const [x, y, w, h] = place(who, k); return `<image class="pz" data-p="${k}" href="${url(who.poses[k].f)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet" decoding="sync"${who.shape === 'round' ? ' clip-path="url(#ip-clip)"' : ''}${more}/>`; };
const frame = (C, who, pics) => (who.shape === 'round'
  ? `<defs><clipPath id="ip-clip"><circle cx="200" cy="276" r="170"/></clipPath></defs><g id="ip-body"><circle cx="200" cy="276" r="176" fill="#fff"/>${pics}<circle cx="200" cy="276" r="172" fill="none" stroke="${C.main}" stroke-width="10"/></g>`
  : `<ellipse cx="200" cy="452" rx="110" ry="11" fill="rgba(20,20,30,.16)"/><g id="ip-body">${pics}</g>`);
const sign = (C, text, op) => `<g id="ip-sign" opacity="${op}"><g transform="rotate(5 300 50)"><rect x="222" y="8" width="166" height="82" rx="16" fill="#fff" stroke="${C.main}" stroke-width="6"/><text id="ip-signt" x="305" y="63" text-anchor="middle" font-size="38" font-weight="900" fill="${C.main}" font-family="NotoSC">${text}</text></g></g>`;
export const svg = (C, who, url) => frame(C, who, Object.keys(who.poses).map((k) => img(who, k, url, k === 'main' ? '' : ' opacity="0"')).join('')) + sign(C, '第1章', 0);
/** 封面上的静态样子 */
export function still(C, who, pose, text, url) {
  const k = who.poses[PIC[pose]] ? PIC[pose] : 'main', r = { point: -5, think: 6, wave: 4 }[pose] || 0, mark = (s, x) => `<text x="${x}" y="98" font-size="84" font-weight="900" fill="${C.main}" stroke="#fff" stroke-width="10" paint-order="stroke" font-family="NotoSC">${s}</text>`;
  return `<svg viewBox="0 0 400 460" overflow="visible"><g transform="rotate(${r} 200 456)">${frame(C, who, img(who, k, url, ''))}</g>${pose === 'sign' ? sign(C, text, 1) : pose === 'think' ? mark('?', 30) : pose === 'surprise' ? mark('!', 30) : pose === 'happy' || pose === 'wave' ? '<g fill="#F2B233"><path d="M40 120 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6z"/><path d="M366 170 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4z"/><path d="M340 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/></g>' : ''}</svg>`;
}
