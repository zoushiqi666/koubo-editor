// 音效：6 套，每套 7 个用处；整套换，也能单独换某一个。生成器、服务、界面共用这一份
// LIB：文件名 → [中文名, 时长, 音量]。都在 engine/sfx 里，全是程序合成的（清脆那套见 test/clear_sfx.py，键盘、粉笔见 test/keychalk_sfx.py）
export const LIB = {
  whoosh: ['呼的一声', 0.57, 0.55], 'whoosh-short': ['短促划过', 0.42, 0.55], pop: ['啵', 0.4, 0.7], 'click-soft': ['轻点', 0.36, 0.35], click: ['点击', 0.2, 0.4], 'impact-bass-1': ['低音落地', 2.1, 0.6], sparkle: ['闪亮', 1.8, 0.5], ping: ['叮', 1.3, 0.6], notification: ['消息提示', 1.6, 0.35], 'key-press': ['按键', 0.2, 0.6], chime: ['风铃', 2.4, 0.6],
  'tech-chap1': ['电子上扬', 0.8, 0.45], 'tech-chap2': ['电子回落', 0.95, 0.45], 'tech-card': ['数字滴答', 0.28, 0.18], 'tech-pop': ['系统提示', 0.85, 0.42], 'tech-bub': ['小机器人', 0.36, 0.16], 'tech-hit': ['低频冲击', 2, 0.6], 'tech-star': ['电子琶音', 1.8, 0.28],
  'paper-chap1': ['翻页', 0.75, 0.6], 'paper-chap2': ['抽纸', 0.57, 0.6], 'paper-card': ['放下一张纸', 0.28, 0.3], 'paper-pop': ['盖章', 0.58, 0.6], 'paper-bub': ['铅笔划两下', 0.38, 0.22], 'paper-hit': ['重重盖章', 1.25, 0.7], 'paper-star': ['翻页加铃', 1.4, 0.3],
  'toon-chap1': ['滑哨', 0.72, 0.32], 'toon-chap2': ['弹簧', 0.72, 0.36], 'toon-card': ['冒泡', 0.16, 0.22], 'toon-pop': ['弹跳木琴', 0.72, 0.4], 'toon-bub': ['啵啵', 0.28, 0.18], 'toon-hit': ['大弹簧', 1.2, 0.5], 'toon-star': ['木琴上行', 1.5, 0.28],
  'keys-chap1': ['敲一行回车', 0.8, 0.62], 'keys-chap2': ['快敲几下', 0.65, 0.7], 'keys-card': ['敲两下键', 0.26, 0.42], 'keys-pop': ['回车加提示音', 0.8, 0.72], 'keys-bub': ['终端嘀嘀', 0.32, 0.16], 'keys-hit': ['重敲回车', 1.2, 0.75], 'keys-star': ['开机提示音', 1.6, 0.2],
  'chalk-chap1': ['粉笔写几笔', 0.8, 0.52], 'chalk-chap2': ['黑板擦擦过', 0.72, 0.36], 'chalk-card': ['粉笔划一笔', 0.28, 0.38], 'chalk-pop': ['敲两下黑板', 0.62, 0.7], 'chalk-bub': ['粉笔点两下', 0.28, 0.38], 'chalk-hit': ['重敲黑板', 1.2, 0.7], 'chalk-star': ['下课铃', 1.7, 0.3],
};
export const USES = { chap: '章节', card: '字卡', pop: '金句', bub: '气泡', hit: '片头重点句', star: '片头片尾' };
const set = (p) => ({ chap: [p + '-chap1', p + '-chap2'], card: [p + '-card'], pop: [p + '-pop'], bub: [p + '-bub'], hit: [p + '-hit'], star: [p + '-star'] });
export const SETS = {
  clear: { name: '清脆', chap: ['whoosh', 'whoosh-short'], card: ['click-soft'], pop: ['pop'], bub: ['ping'], hit: ['impact-bass-1'], star: ['sparkle'] },
  tech: { name: '科技', ...set('tech') }, paper: { name: '纸张', ...set('paper') }, toon: { name: '卡通', ...set('toon') },
  keys: { name: '键盘', ...set('keys') }, chalk: { name: '粉笔', ...set('chalk') },
};
/** 某个用处第 k 次出现时放哪个声音 → [文件名, 时长, 音量]；cfg = { set, over: { 用处: 文件名 | 'none' | 'my' }, my: { 用处: { f, name, dur } } } */
export function pickSfx(cfg, use, k = 0) {
  if (!cfg) { if (use === 'bub') return null; cfg = {}; } // 2.0 的老工程：气泡本来就没有声音
  const o = cfg.over?.[use]; if (o === 'none') return null;
  if (o === 'my' && cfg.my?.[use]) return [cfg.my[use].f, cfg.my[use].dur, 0.6];
  const L = LIB[o] ? [o] : (SETS[cfg.set] || SETS.clear)[use], f = L[k % L.length]; return [f, LIB[f][1], LIB[f][2]];
}
export const sfxFiles = (cfg) => [...new Set(Object.keys(USES).flatMap((u) => [0, 1].map((k) => pickSfx(cfg, u, k)?.[0])).filter(Boolean))];
