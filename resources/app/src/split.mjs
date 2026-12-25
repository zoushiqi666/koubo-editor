// 长草稿、长视频怎么分段（浏览器和 Node 共用，不碰文件）：按空白分段、拼回原速、字幕换算、切点建议
import { r3 } from './core.mjs';

export const FPS = 30, LONG = 15 * 60; // LONG：一段超过这么久就给切点建议
const LO = 8 * 60, HI = 12 * 60; // 建议每集多长

/** 主视频轨 = 总时长最长的那条，挪到最前面，再交给 draftToSource */
export function mainFirst(J) {
  const len = (t) => t.segments.reduce((n, s) => n + s.target_timerange.duration, 0), V = J.tracks.filter((t) => t.type === 'video' && t.segments.length).sort((a, b) => len(b) - len(a));
  return V.length < 2 ? J : { ...J, tracks: [V[0], ...J.tracks.filter((t) => t !== V[0])] };
}
/** 每个切口按原速排好：f0 从素材第几帧取，n 取几帧，u 放在拼好的片子第几帧 */
export function lay(clips) {
  let u = 0; return clips.map((c) => { const n = Math.max(1, Math.round((c.photo ? c.d : c.len) * FPS)), x = { ...c, f0: Math.round((c.a || 0) * FPS), n, u }; u += n; return x; });
}
/** 相邻切口之间空 gap 秒以上就分开。每段：o、d 是在草稿里的位置和长度，dur 是还原成原速后多长 */
export function segsOf(clips, gap = 1) {
  const G = []; for (const c of clips) { const g = G[G.length - 1], l = g?.[g.length - 1]; if (l && c.o - l.o - l.d < gap - 1e-6) g.push(c); else G.push([c]); }
  return G.map((g) => { const L = lay(g), e = L[L.length - 1]; return { o: L[0].o, d: r3(e.o + e.d - L[0].o), dur: r3((e.u + e.n) / FPS), clips: L }; });
}
/** 草稿里的字幕 → 这一段拼好以后的时间（切口变过速也对得上） */
export function capsIn(clips, caps) {
  const last = clips[clips.length - 1], a = clips[0].o, z = last.o + last.d;
  const at = (t, end) => { // 落在切口之间的小空隙里：开头往后靠，结尾往前靠
    let c = clips.findLast((x) => x.o <= t + 1e-3) || clips[0]; if (t >= c.o + c.d - 1e-3 && !end) c = clips[clips.indexOf(c) + 1] || c;
    return (c.u + Math.min(1, Math.max(0, (t - c.o) / c.d)) * c.n) / FPS;
  };
  return caps.filter((c) => Math.min(c.e, z) - Math.max(c.s, a) > 0.1).map((c) => ({ s: r3(at(Math.max(c.s, a))), e: r3(at(Math.min(c.e, z) - 1e-3, true)), raw: c.raw })).filter((c) => c.e > c.s);
}
/** 从一段里取 [a, b) 秒，做成一集：切口从 0 重新排，字幕跟着挪 */
export function piece(clips, caps, a, b) {
  const x = Math.round(a * FPS), y = Math.round(b * FPS);
  const L = clips.filter((c) => c.u < y && c.u + c.n > x).map((c) => { const s = Math.max(x, c.u), e = Math.min(y, c.u + c.n); return { file: c.file, photo: c.photo, crop: c.crop, vol: c.vol, f0: c.f0 + s - c.u, n: e - s, u: s - x }; });
  return { clips: L, caps: caps.filter((c) => { const m = (c.s + c.e) / 2; return m >= a && m < b; }).map((c) => ({ s: r3(Math.max(0, c.s - a)), e: r3(Math.min(b, c.e) - a), raw: c.raw })) };
}
/** 素材里的停顿（按文件，[[起,止]] 秒）→ 这一段里的停顿。切口两边都安静的连成一个 */
export function pausesIn(clips, sil) {
  const out = [];
  for (const c of clips) for (const [s, e] of sil[c.file] || []) {
    const a = Math.max(s, c.f0 / FPS), b = Math.min(e, (c.f0 + c.n) / FPS); if (b - a < 0.05) continue;
    const x = c.u / FPS + a - c.f0 / FPS, y = x + b - a, l = out[out.length - 1]; if (l && x - l[1] < 0.05) l[1] = y; else out.push([x, y]);
  }
  return out.filter(([a, b]) => b - a >= 0.4).map(([a, b]) => [r3(a), r3(b)]);
}

const CUE = /^(好|那|那么|然后|所以|嗯|啊|呃|哎|OK|ok|[，,\s])*(接下来|下面|下一|第[二三四五六七八九十]|最后|再来|再看|我们来看|现在我们|另外|还有一个|好了)/;
/** 在 t 这里切，好不好、为什么 */
export function cutAt(t, pauses, caps) {
  const p = pauses.find(([a, b]) => t >= a - 0.05 && t <= b + 0.05), gap = p ? p[1] - p[0] : 0, next = caps.find((c) => c.s >= t - 0.3), cue = !!next && next.s - t < 3 && CUE.test(next.raw), on = !p && caps.some((c) => c.s < t - 0.1 && c.e > t + 0.1);
  const said = next ? `下一句是“${next.raw.slice(0, 14)}${next.raw.length > 14 ? '…' : ''}”` : '';
  return { t: r3(t), score: Math.min(4, gap) + (cue ? 3 : 0), why: [gap ? `这里停了 ${gap.toFixed(1)} 秒` : on ? '这里正在说话，可能会切断一句' : '这里没有明显的停顿', said].filter(Boolean).join('，') };
}
/** 太长的一段建议在哪切：每集 8~12 分钟，挑停得久、话题要换的地方。返回 [{ t, why }] */
export function suggest(dur, pauses, caps) {
  if (dur <= LONG) return [];
  const mid = ([a, b]) => Math.round(((a + b) / 2) * FPS) / FPS, C = pauses.filter(([a, b]) => b - a >= 0.5 && a > 60 && b < dur - 60).map((p) => cutAt(mid(p), pauses, caps));
  const off = (len) => (len < LO ? 0.5 + (LO - len) / 10 : len > HI ? 0.5 + (len - HI) / 10 : 0.5 * ((len - 600) / 120) ** 2), P = [{ t: 0, v: 0 }, ...C, { t: dur, score: 0 }];
  for (let j = 1; j < P.length; j++) for (let i = 0; i < j; i++) { const v = P[i].v + P[j].score - off(P[j].t - P[i].t); if (P[j].v === undefined || v > P[j].v) { P[j].v = v; P[j].by = i; } }
  const out = []; for (let k = P[P.length - 1].by; k > 0; k = P[k].by) out.unshift({ t: P[k].t, why: P[k].why });
  return out;
}
