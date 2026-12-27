// 核心逻辑（浏览器和 Node 共用，不碰文件）：字幕解析、剪辑表、自动删句、自动编排
export const r3 = (x) => Math.round(x * 1000) / 1000;
const r4 = (x) => Math.round(x * 10000) / 10000;
// 和 Python 的 round 一致（正好 .5 时取偶数），这样剪辑点和工具包逐帧相同
const pyRound = (x) => { const r = Math.round(x); return Math.abs(x % 1) === 0.5 && r % 2 ? r - 1 : r; };

export function parseSrt(txt) {
  const ts = (s) => { const [h, m, r] = s.trim().split(':'); const [a, b = '0'] = r.replace('.', ',').split(','); return +h * 3600 + +m * 60 + +a + +b.padEnd(3, '0').slice(0, 3) / 1000; };
  const out = [];
  for (const b of txt.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim().split(/\n\s*\n/)) {
    const L = b.trim().split('\n').filter((x) => x.trim());
    if (L.length < 3 || !L[1].includes('-->')) continue;
    const [a, z] = L[1].split('-->');
    out.push({ i: parseInt(L[0], 10), s: ts(a), e: ts(z), raw: L.slice(2).join('').trim() });
  }
  return out;
}

export const toSrt = (rows) => {
  const f = (t) => { const ms = Math.round(t * 1000); const p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
  return rows.map((r, n) => `${n + 1}\n${f(r.start)} --> ${f(r.end)}\n${r.text}\n`).join('\n');
};

/** 把两份识别结果合成一份：以画面上读出来的（A）为准，没读到的地方用听出来的（B）补；chk 是要人看一眼的原因 */
export function joinWords(A, B) {
  if (!A?.length) return B || []; if (!B?.length) return A.map((a) => ({ s: a.s, e: a.e, raw: a.raw, ...(a.score < 0.85 ? { chk: '画面上的字认得不太准' } : {}) }));
  const heard = B.flatMap((b) => { const n = norm(b.raw); return [...n].map((c, i) => [b.s + ((b.e - b.s) * (i + 0.5)) / n.length, c]); }), near = (s, e) => heard.filter(([t]) => t > s - 0.6 && t < e + 0.6).map((x) => x[1]).join('');
  const out = A.map((a) => { const n = norm(a.raw), h = near(a.s, a.e), k = n.length ? lcs(n, h) / n.length : 1, chk = a.score < 0.85 ? '画面上的字认得不太准' : n.length > 3 && k < 0.4 && !/[a-z]{3}/.test(n) ? '画面上的字和声音对不上' : ''; return { s: a.s, e: a.e, raw: a.raw, ...(chk ? { chk } : {}) }; });
  for (const b of B) {
    let s = b.s, e = b.e; for (const a of A) if (a.e > s && a.s < e) { if (a.s - s > e - a.e) e = Math.min(e, a.s); else s = Math.max(s, a.e); } if (e - s < 0.5 || e - s < (b.e - b.s) * 0.6) continue;
    const n = norm(b.raw); if (n.replace(/[嗯啊呃额哦哎唉诶]/g, '').length < 2 || lcs(n, norm(A.filter((a) => a.e > b.s - 1.5 && a.s < b.e + 1.5).map((a) => a.raw).join(''))) / n.length > 0.7) continue; // 旁边那句已经写了
    out.push({ s, e, raw: b.raw, chk: '画面上没有这句，是听出来的' });
  }
  return out.sort((a, b) => a.s - b.s);
}

/** 去句首句尾的语气词，再按模板的替换表改错字 */
export function cleanText(t, clean = {}) {
  const head = clean.head || ['啊', '呃', '嗯', '额'], tail = clean.tail || ['对吧', '是吧'];
  if (head.length) t = t.replace(new RegExp(`^(${head.join('|')})+`), '');
  if (tail.length) t = t.replace(new RegExp(`(${tail.join('|')})$`), '');
  for (const [a, b] of clean.replace || []) if (a) t = swapWord(t, a, b);
  return t.trim();
}
/** 把 a 都换成 b；b 里面含着 a 时，已经对的不再换一遍 */
export const swapWord = (t, a, b) => (b.includes(a) ? t.split(b).map((x) => x.split(a).join(b)).join(b) : t.split(a).join(b));
/** 比较改字前后，找出改了哪几个词：[[错, 对], …]。只加字、只删字、整句重写的不算 */
export function fixesOf(a, b) {
  const A = [...a], B = [...b], L = Array.from({ length: A.length + 1 }, () => new Uint16Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  if (L[0][0] < Math.min(A.length, B.length) * 0.3 && A.length > 6 && a.toLowerCase() !== b.toLowerCase()) return [];
  const H = []; let i = 0, j = 0; while (i < A.length || j < B.length) { if (i < A.length && j < B.length && A[i] === B[j]) { i++; j++; continue; } const s = [i, j]; while ((i < A.length || j < B.length) && !(i < A.length && j < B.length && A[i] === B[j])) { if (j >= B.length || (i < A.length && L[i + 1][j] >= L[i][j + 1])) i++; else j++; } H.push([s[0], i, s[1], j]); }
  const w = (c) => /[A-Za-z0-9]/.test(c || ''), out = [];
  for (const h of H) { // 英文按整个单词算
    while (h[0] > 0 && h[2] > 0 && w(A[h[0] - 1]) && w(B[h[2] - 1]) && (w(A[h[0]]) || w(B[h[2]]))) { h[0]--; h[2]--; } while (w(A[h[1]]) && w(B[h[3]]) && (w(A[h[1] - 1]) || w(B[h[3] - 1]))) { h[1]++; h[3]++; }
    const p = out[out.length - 1]; if (p && h[0] <= p[1]) { p[1] = Math.max(p[1], h[1]); p[3] = Math.max(p[3], h[3]); } else out.push(h);
  }
  return out.filter(([a0, a1, b0, b1]) => a1 > a0 && b1 > b0).map(([a0, a1, b0, b1]) => { if (a1 - a0 === 1 && !w(A[a0])) { if (a0 > 0 && b0 > 0 && !/[\s，。]/.test(A[a0 - 1])) { a0--; b0--; } else if (a1 < A.length && b1 < B.length) { a1++; b1++; } } return [A.slice(a0, a1).join('').trim(), B.slice(b0, b1).join('').trim()]; }) // 单个字容易误伤，带上旁边一个字
    .filter(([x, y]) => x && y && x !== y && x.length <= 16 && y.length <= 16);
}
/** 一句话当前显示的字幕：手改过用手改的，否则自动清理 */
export const textOf = (x, clean) => (x.text !== undefined && x.text !== null ? x.text : cleanText(x.raw, clean));

const sub = (segs, a, b) => {
  const out = [];
  for (const [x, y] of segs) {
    if (b <= x || a >= y) { out.push([x, y]); continue; }
    if (a > x) out.push([x, a]);
    if (y > b) out.push([b, y]);
  }
  return out;
};
const add = (segs, a, b) => {
  const out = [];
  for (const [x, y] of segs) { if (y < a - 1e-6 || x > b + 1e-6) out.push([x, y]); else { a = Math.min(a, x); b = Math.max(b, y); } }
  out.push([a, b]);
  return out.sort((p, q) => p[0] - q[0]);
};

/** 剪辑表：和工具包的 edl.py 同一套算法，再叠加手工微调 ops。sil 是 [[起,止],…] 原始静音段 */
export function edl(p, sil, withOps = true) {
  const C = { pre: 0.06, post: 0.1, bridge: 0.3, silence_keep: 0.22, ...p.cut }, fps = p.fps;
  const kept = p.sentences.filter((x) => !x.del && (x.noText || textOf(x, p.clean))).sort((a, b) => a.s - b.s);
  const iv = [];
  for (const k of kept) {
    const a = k.s - C.pre, b = k.e + C.post, last = iv[iv.length - 1];
    if (last && a - last[1] <= C.bridge - C.pre - C.post + 0.2) last[1] = Math.max(last[1], b);
    else iv.push([Math.max(0, a), b]);
  }
  const cuts = C.silence_off ? [] : sil.filter(([a, b]) => b - a - C.silence_keep > 0.1).map(([a, b]) => [a + C.silence_keep / 2, b - C.silence_keep / 2]);
  let res = [];
  for (const [a, b] of iv) {
    let pieces = [[a, b]];
    for (const [h0, h1] of cuts) {
      if (h1 <= a || h0 >= b) continue;
      const nxt = [];
      for (const [x, y] of pieces) {
        if (h1 <= x || h0 >= y) { nxt.push([x, y]); continue; }
        if (h0 - x > 0.05) nxt.push([x, h0]);
        if (y - h1 > 0.05) nxt.push([h1, y]);
      }
      pieces = nxt;
    }
    res.push(...pieces);
  }
  const end = Math.floor((p.dur || 1e9) * fps) / fps;
  res = res.map(([a, b]) => [pyRound(a * fps) / fps, Math.min(end, pyRound(b * fps) / fps)]).filter(([a, b]) => b - a >= 2 / fps - 1e-9);
  const ops = withOps ? p.ops || [] : [];
  for (const o of ops) res = o.keep ? add(res, o.a, o.b) : sub(res, o.a, o.b);
  if (ops.length) res = res.filter(([a, b]) => b - a >= 2 / fps - 1e-6);
  let out = 0;
  const segs = res.map(([a, b]) => { const s = { src: r4(a), end: r4(b), out: r4(out) }; out += b - a; return s; });
  const caps = [];
  if (segs.length) {
    const remap = (t, side) => {
      for (const s of segs) {
        if (s.src - 1e-6 <= t && t <= s.end + 1e-6) return s.out + t - s.src;
        if (t < s.src) return side === 'start' ? s.out : s.out - 0.001;
      }
      const l = segs[segs.length - 1]; return l.out + l.end - l.src;
    };
    for (const k of kept) {
      const text = textOf(k, p.clean);
      if (k.hide || !text) continue;
      if (ops.length && !segs.some((s) => Math.min(s.end, k.e) - Math.max(s.src, k.s) > 0.08)) continue; // 声音整段被手工剪掉了
      const s = remap(k.cs ?? k.s, 'start'); let e = remap(k.ce ?? k.e, 'end');
      if (e - s < 0.25) e = s + 0.25;
      caps.push({ id: 'c' + caps.length, i: k.i, text, start: r3(s), end: r3(e), src: Math.round(k.s * 100) / 100 });
    }
  }
  return { segs, caps, duration: r4(out) };
}

export function srcToOut(segs, t) {
  for (const s of segs) { if (t < s.src) return s.out; if (t <= s.end) return s.out + t - s.src; }
  const l = segs[segs.length - 1]; return l ? l.out + l.end - l.src : 0;
}
export function outToSrc(segs, t) {
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].out <= t) lo = m; else hi = m - 1; }
  const s = segs[lo]; return s ? Math.min(s.end, s.src + Math.max(0, t - s.out)) : 0;
}

/** 正片时间 → 挂在哪一句 + 偏移 */
export function anchor(caps, t) {
  let c = caps[0];
  for (const x of caps) { if (x.start <= t + 1e-3) c = x; else break; }
  return c ? { at: c.i, dt: r3(t - c.start) } : null;
}

// ---------------- 自动删句 ----------------
const norm = (t) => t.replace(/[\s，。,.!?！？、“”"'：:；;]/g, '').toLowerCase();
function lcs(a, b) {
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) { const cur = [0]; for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; }
  return prev[b.length];
}
/** 废话分：结巴、想不起来、话没说完、口头禅占比，越高越像废话 */
function junk(raw, FILL) {
  const t = norm(raw), why = []; let v = 0;
  const hit = (n, w) => { v += n; why.push(w); };
  if (/([\u4e00-\u9fa5])\1\1/.test(t) || /([\u4e00-\u9fa5]{2,4})\1/.test(t)) hit(2, '结巴重复');
  else if (/(我我|你你|他他|不不|那那|是是|给给|就就|后后|这这|在在|装装|要要)/.test(t)) hit(1.5, '结巴');
  if (/来着|忘记|忘了|想不起|说错|不对|什么什么|百度一下|不好意思/.test(t)) hit(2, '边想边说');
  if (/什么呢$|什么意思|是什么$|的什么|进行什么/.test(t)) hit(1.5, '空问句');
  if (/^(啊|呃|哎|嗯|诶)/.test(t)) hit(1, '语气词开头');
  if (/[啊呃嗯诶]/.test(t.slice(1))) hit(0.75, '中间有语气词');
  if (/(这个|那个|这一个|一个|什么|就是|如果说你?|假如说你?|或者说|还是|因为|也是|都是|有|[啊呃我你要是给把])$/.test(t)) hit(1, '话没说完');
  if (/^(这个是|这是我们|这些都是|这些东西|这个东西|那这里面|所以这里面|然后这里面|就比如说|相当于)/.test(t)) hit(0.75, '空起头');
  const rest = FILL ? t.replace(FILL, '').length : t.length;
  if (rest <= t.length * 0.35) hit(1.5, '多是口头禅'); else if (rest <= t.length * 0.55) hit(1, '口头禅多');
  if (rest <= 3) hit(0.75, '信息很少');
  return [v, why.join('、')];
}
/** 返回 Map(句号 → {why, sure})：sure 的直接删，不 sure 的只标黄让人看 */
export function autoClean(sentences, clean) {
  const out = new Map(), S = sentences;
  const fill = (clean.fillers || []).slice().sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const FILL = fill.length ? new RegExp(`(${fill.join('|')})`, 'g') : null;
  const drop = clean.drop || [], maybe = clean.maybe || [];
  const N = S.map((x) => norm(x.raw));
  S.forEach((x, n) => {
    const t = N[n];
    if (!t) return;
    const hit = drop.find((k) => t.includes(norm(k)));
    if (hit) return out.set(x.i, { why: `含“${hit}”`, sure: true });
    if (clean.fillerOnly !== false && FILL && !t.replace(FILL, '')) return out.set(x.i, { why: '只有语气词', sure: true });
    if (clean.repeat !== false) for (let k = 1; k <= 2 && n + k < S.length; k++) {
      const u = N[n + k];
      if (!u || S[n + k].s - x.e > 6) break;
      const same = lcs(t, u) / t.length;
      if (t.length >= 4 && same >= (clean.repeatSim || 0.8) && u.length >= t.length * 0.8) return out.set(x.i, { why: `和第 ${S[n + k].i} 句重复`, sure: true });
      if (k === 1 && t.length <= 4 && t.length >= 2 && u.startsWith(t)) return out.set(x.i, { why: '说了半句又重说', sure: true });
    }
    const m = maybe.find((k) => t.includes(norm(k)));
    if (m) return out.set(x.i, { why: `可能是闲话：“${m}”`, sure: false });
    if (clean.score === false) return;
    const [v, why] = junk(x.raw, FILL);
    if (v >= (clean.scoreDelete ?? 4)) out.set(x.i, { why, sure: true });
    else if (v >= (clean.scoreMark ?? 2)) out.set(x.i, { why, sure: false });
  });
  return out;
}

// ---------------- 自动编排（按模板规则，不用 AI） ----------------
const STOP = new Set('我们 你们 他们 这个 那个 一个 什么 就是 然后 可以 现在 因为 所以 如果 但是 或者 还有 没有 不是 这样 那样 这里 那里 时候 东西 这些 那些 其实 比如 比如说 知道 觉得 可能 已经 自己 怎么 怎样 大家 同学 同学们 一下 一些 这种 那种 里面 上面 下面 出来 进去 起来 直接 需要 应该 还是 就会 的话 说白了 来说 而且 包括 以后 之前 之后 然后呢 相当于 相当 基本 基本上 当然 刚才 刚刚 今天 明天 昨天 一样 不同 很多 比较 非常 特别 看到 看看 告诉 出现 进行 使用 开始 一种 一点 有些 有的 整个 所有 任何 问题 情况 方面 部分 地方 后面 前面 第一 第二 第三 第一个 第二个 第三个 几个 两个 三个 四个 多少 为什么 如何 是否 只是 只有 只要 就要 不要 不会 不能 不用 也是 都是 还要 想要 我要 帮我 给我 假如 假如说 好像 的时候'.split(' '));
let SEG = null;
const words = (t) => { SEG ||= new Intl.Segmenter('zh', { granularity: 'word' }); return [...SEG.segment(t)].filter((w) => w.isWordLike).map((w) => w.segment); };
const okWord = (w) => !STOP.has(w) && (/^[A-Za-z][A-Za-z0-9.+#-]{1,}$/.test(w) || /^[\u4e00-\u9fa5]{2,}$/.test(w));
const wlen = (s) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.55), 0);
/** 截到 max 个汉字宽，尽量断在词的边界上 */
export function short(t, max) {
  t = t.replace(/[，。,.!?！？\s]+$/, '');
  if (wlen(t) <= max) return t;
  let out = '';
  SEG ||= new Intl.Segmenter('zh', { granularity: 'word' });
  for (const w of SEG.segment(t)) { if (wlen(out + w.segment) > max) break; out += w.segment; }
  return (out || t.slice(0, max)).replace(/[的了和跟与把在是，、\s]+$/, '');
}

export function autoPlan(p, caps, duration, tpl, follow = []) {
  const K = tpl.pack || {}, dict = K.cards?.dict || [];
  const tf = new Map();
  const W = caps.map((c) => words(c.text).filter(okWord));
  W.flat().forEach((w) => tf.set(w, (tf.get(w) || 0) + 1));
  const plan = { chapters: [], cards: [], pops: [], bubbles: [], acts: [], zooms: [], wides: autoWides(follow, caps, duration) };
  const lead = new RegExp(`^(${['那么', '那', '好', '然后', '接下来', '首先', '所以', '这个', '就是', '我们', '大家', '其实', '呢', '嗯', '来', '最后', '第[一二三四五六七八九十]个?'].join('|')})+`);
  const strip = (t) => t.replace(lead, '') || t;

  // 章节：找“接下来 / 第二个 / 停顿长”的句子，按目标间隔切
  if (K.chapters?.on !== false && caps.length) {
    const every = K.chapters?.every || 90, cues = K.chapters?.cues || [];
    const score = caps.map((c, n) => {
      const prev = caps[n - 1], gap = prev ? c.src - prev.src - (prev.end - prev.start) : 9;
      return (cues.some((q) => c.text.startsWith(q)) ? 3 : cues.some((q) => c.text.slice(0, 6).includes(q)) ? 1.5 : 0) + Math.min(1.5, Math.max(0, gap) * 0.6);
    });
    const marks = [0];
    for (;;) {
      const t = caps[marks[marks.length - 1]].start;
      if (duration - t < every * 1.5) break;
      let best = -1, bs = -1e9;
      caps.forEach((c, n) => { const d = c.start - t; if (d < every * 0.55 || d > every * 1.45) return; const s = score[n] - Math.abs(d - every) / every; if (s > bs) { bs = s; best = n; } });
      if (best < 0) break;
      marks.push(best);
    }
    const used = new Set();
    marks.forEach((m, k) => {
      const to = marks[k + 1] ?? caps.length, loc = new Map();
      for (let n = m; n < to; n++) W[n].forEach((w) => loc.set(w, (loc.get(w) || 0) + 1));
      for (let n = m; n < to; n++) for (const d of dict) if (caps[n].text.includes(d.k)) loc.set(d.k, (loc.get(d.k) || 0) + 2);
      const rank = [...loc].map(([w, c]) => [w, c * (c / Math.max(c, tf.get(w) || c)) * (used.has(w) ? 0.2 : 1) * (w.length > 2 ? 1.2 : 1)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
      const pick = []; for (const w of rank) { if (pick.some((q) => q.includes(w) || w.includes(q))) continue; pick.push(w); if (pick.length === 3) break; }
      pick.slice(0, 1).forEach((w) => used.add(w));
      const d = dict.find((x) => x.k === pick[0]);
      plan.chapters.push({ at: caps[m].i, title: short(d?.title || pick[0] || strip(caps[m].text), 9), sub: pick.length > 1 ? pick.slice(1).join(' · ') : short(strip(caps[m].text), 12) });
    });
  }

  // 字卡：模板词典优先，其次是反复出现的词
  if (K.cards?.on !== false) {
    const gap = K.cards?.gap || 15, seen = new Map();
    let last = -99;
    caps.forEach((c, n) => {
      if (c.start - last < gap) return;
      const fresh = (k) => !seen.has(k) || c.start - seen.get(k) > 120;
      const d = dict.filter((x) => c.text.includes(x.k) && fresh(x.k)).sort((a, b) => b.k.length - a.k.length)[0];
      let card = d && { icon: d.icon || 'spark', title: d.title || d.k, sub: d.sub || short(strip(c.text), 15), key: d.k };
      if (!card && c.start - last > gap * 1.3) {
        const w = W[n].filter((x) => tf.get(x) >= (K.cards?.minCount || 3) && fresh(x)).sort((a, b) => tf.get(b) * b.length - tf.get(a) * a.length)[0];
        if (w) card = { icon: 'spark', title: short(w, 10), sub: short(strip(c.text), 15), key: w };
      }
      if (!card) return;
      seen.set(card.key, c.start); last = c.start;
      plan.cards.push({ at: c.i, icon: card.icon, title: card.title, sub: card.sub === card.title ? '' : card.sub });
    });
  }

  const fl = (tpl.clean?.fillers || []).slice().sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const FILL = fl.length ? new RegExp(`(${fl.join('|')})`, 'g') : null, J = caps.map((c) => junk(c.text, FILL)[0] + (/然后|这里面|我们[啊这]/.test(c.text) ? 1 : 0)); // 越高越像半截话
  // 金句：带转折、强调、结论的短句
  const cueOf = (t) => (K.pops?.cues || []).reduce((s, q) => s + (t.includes(q) ? 1 : 0), 0);
  const scoreP = caps.map((c) => { const L = wlen(c.text), k = cueOf(c.text); return k && L >= 4 && L <= 14 && J[caps.indexOf(c)] < 1 ? k + (L <= 10 ? 0.5 : 0) : 0; });
  if (K.pops?.on !== false) {
    const max = Math.max(1, Math.round(duration / (K.pops?.every || 150)));
    const take = [];
    [...scoreP.keys()].filter((n) => scoreP[n] > 0).sort((a, b) => scoreP[b] - scoreP[a]).forEach((n) => {
      if (take.length >= max) return;
      const t = caps[n].start;
      if (take.some((m) => Math.abs(caps[m].start - t) < 30) || plan.chapters.some((c) => { const x = caps.find((q) => q.i === c.at); return t - x.start > -3 && t - x.start < 4; })) return;
      take.push(n);
    });
    take.sort((a, b) => a - b).forEach((n) => { const o = [n + 1, n - 1, n + 2].filter((m) => caps[m]).sort((x, y) => J[x] - J[y])[0], q = caps[o]; plan.pops.push({ at: caps[n].i, a: short(strip(caps[n].text), 11), b: q ? short(strip(q.text), 15) : '' }); });
  }

  // 气泡和小人动作：按词典
  let lb = -99, la = -99;
  const act = (c, a) => { if (c.start - la > 6) { plan.acts.push({ at: c.i, act: a }); la = c.start; } };
  caps.forEach((c) => {
    const b = K.bubbles?.on !== false && c.start - lb > (K.bubbles?.gap || 35) && (K.bubbles?.dict || []).find((x) => c.text.includes(x.k));
    if (b) { plan.bubbles.push({ at: c.i, text: b.text }); lb = c.start; if (b.act) act(c, b.act); return; }
    if (K.acts === false) return;
    if (plan.pops.some((x) => x.at === c.i)) act(c, 'surprise');
    else if (/为什么|怎么|什么呢|[吗?？]$/.test(c.text)) act(c, 'think');
    else if (/成功|很好|完成|搞定|厉害|不错/.test(c.text)) act(c, 'happy');
    else if (plan.cards.some((x) => x.at === c.i) && c.start - la > 14) act(c, 'point');
  });

  // 放大镜头：画面变化区域
  if (K.zooms?.on !== false) plan.zooms = autoZooms(follow, caps, duration, { ...K.zooms, out: p.layout?.out }, plan);

  // 片头钩子：连着几句，总长 4~9 秒，分数最高
  let hook = null, hs = 0;
  if (K.hook?.on !== false) for (let a = 0; a < caps.length; a++) for (let b = a + 1; b < Math.min(caps.length, a + 5); b++) {
    const len = caps[b].end - caps[a].start;
    if (len > 9) break;
    if (len < 4) continue;
    if (caps[b].start - caps[b - 1].end > 1) break;
    if (J[a] >= 1 || J[b] >= 1) continue;
    let s = scoreP[b] * 2 - J[b] * 2; for (let n = a; n < b; n++) s += -J[n] * 1.5 + scoreP[n] + (/为什么|怎么|[吗?？]$|以为/.test(caps[n].text) ? 1 : 0);
    if (s > hs) { hs = s; hook = { from: caps[a].i, to: caps[b].i }; }
  }
  const icons = ['layers', 'target', 'list', 'box'];
  const step = Math.max(1, plan.chapters.length / 4);
  const points = Array.from({ length: Math.min(4, plan.chapters.length) }, (_, k) => plan.chapters[Math.floor(k * step)]).map((c, k) => [dict.find((d) => d.title === c.title || d.k === c.title)?.icon || icons[k], c.title, c.sub]);
  const highlight = [...new Set([...dict.filter((d) => caps.some((c) => c.text.includes(d.k))).map((d) => d.k), ...[...tf].filter(([w, c]) => c >= 4 && w.length >= 2).sort((a, b) => b[1] - a[1]).slice(0, 14).map((x) => x[0])])];
  return { plan, hook, points, highlight };
}

/** 正片时间段 → 放大镜头的挂句方式（gen.mjs：t0=from句-0.1+dt0，t1=to句+0.6+dt1） */
export function zoomFrom(caps, t0, t1) {
  const a = anchor(caps, t0 + 0.1), b = anchor(caps, t1 - 0.6);
  return a && b ? { from: a.at, dt0: a.dt, to: b.at, dt1: b.dt } : {};
}
export function zoomRange(caps, z) {
  const f = capAt(caps, z.from), t = capAt(caps, z.to);
  if (!f || !t) return null;
  const t0 = f.start - 0.1 + (z.dt0 || 0);
  return [t0, Math.max(t0 + (z.dt1 === undefined ? 2.5 : 1), t.start + 0.6 + (z.dt1 || 0))];
}

/** 把跟随分析（原片时间）换成正片时间，丢掉被剪掉的 */
export function followToOut(events, segs) {
  const out = [];
  for (const e of events) {
    const g = segs.find((s) => e.t >= s.src && e.t <= s.end); if (!g) continue;
    out.push({ ...e, t0: r3(g.out + e.t - g.src), t1: r3(Math.max(srcToOut(segs, e.t1), g.out + e.t - g.src)) });
  }
  return out;
}
const POINT = /这里|这个位置|看到|点击|点一下|点开|打开|输入|选择|勾|按钮|注意|重点|关键|右键|双击|粘贴|复制/;
/**
 * 画面变化 → 放大镜头。跟着说话走：从那句话开头推近，讲完那句才拉回；挨得近的重点不缩回全景，直接移过去（path）。
 * K = { full: 每分钟最多挑几处全屏放大, min, max: 倍数范围, out: 素材画幅 }
 */
export function autoZooms(follow, caps, duration, K = {}, plan = {}) {
  const lo = K.min || 1.25, hi = K.max || 2, clip = (s) => Math.round(Math.min(hi, Math.max(lo, s)) * 100) / 100, out = [];
  const capOf = (t) => { let c = null; for (const x of caps) { if (x.start <= t + 0.3) c = x; else break; } return c; };
  for (const e of follow) {
    const c = capOf(e.t0), a = Math.max(0, c && e.t0 - c.start < 1.5 ? c.start - 0.05 : e.t0 - 0.35), d = capOf(e.t1), s = clip(e.s), l = out[out.length - 1];
    const b = Math.min(duration - 0.3, Math.max(e.t1 + 1.2, a + 2.6, Math.min(d ? d.end + 0.2 : 0, e.t1 + 5)));
    if (b - a < 1.5) continue;
    if (l && a < l.t1 + 2.2) {
      const q = l.path[l.path.length - 1] || l, { w: W, h: H } = K.out || { w: 1920, h: 1080 };
      if (Math.abs(e.x - q.x) < (W / q.s) * 0.28 && Math.abs(e.y - q.y) < (H / q.s) * 0.28) { if (b - l.t0 <= 16) l.t1 = Math.max(l.t1, b); continue; } // 还在同一块里，接着停
      const t = r3(Math.max(a, l.t0 + (q.t || 0) + 3.2) - l.t0); // 每个点至少停 3 秒，不然晃眼
      if (l.path.length < 2 && t < a - l.t0 + 1.5 && l.t0 + t + 2.6 < b + 1 && b - l.t0 <= 15) { l.path.push({ t, x: e.x, y: e.y, s }); l.t1 = Math.min(duration - 0.3, Math.max(l.t1, b, l.t0 + t + 2.8)); continue; }
    }
    if (l && a < l.t1 + 3.5) continue; // 拉回来以后歇几秒再推
    out.push({ t0: a, t1: b, x: e.x, y: e.y, s, path: [] });
  }
  if (K.full !== 0) { // 全屏放大：挑小块的、说到“看这里”之类的，避开转场和金句
    const busy = [...(plan.chapters || []).map((c) => capAt(caps, c.at)?.start), ...(plan.pops || []).map((c) => capAt(caps, c.at)?.start)].filter((t) => t !== undefined), per = K.full || 1, got = [];
    const val = (z) => (z.s - lo) / Math.max(0.1, hi - lo) + (caps.some((c) => c.end > z.t0 && c.start < z.t1 && POINT.test(c.text)) ? 1 : 0);
    for (const z of out.filter((z) => z.t1 - z.t0 >= 3 && z.t1 - z.t0 < 12 && !busy.some((t) => t > z.t0 - 3.5 && t < z.t1 + 0.5)).sort((p, q) => val(q) - val(p))) {
      if (val(z) < 0.5 || got.length >= Math.ceil((duration / 60) * per) || got.some((g) => Math.abs(g.t0 - z.t0) < 45 / per)) continue; z.full = true; z.t1 = Math.max(z.t0 + 2.6, z.t1 - 0.6); got.push(z); // 早一点缩，下一句字幕出来时画面已经收好
    }
  }
  return out.map((z) => ({ ...zoomFrom(caps, z.t0, z.t1), x: z.x, y: z.y, s: z.s, ...(z.full ? { full: true } : {}), ...(z.path.length ? { path: z.path } : {}) })).filter((z) => z.from !== undefined);
}
/** 自动切换布局：画面一直在动的地方是在演示操作，录屏铺满；其余是在讲概念，字卡放旁边 */
export function autoWides(follow, caps, duration) {
  const out = [];
  for (const e of follow) { const l = out[out.length - 1]; if (l && e.t0 - l.b < 10) { l.b = Math.max(l.b, e.t1); l.n++; } else out.push({ a: e.t0, b: e.t1, n: 1 }); }
  const L = []; for (const w of out.filter((w) => w.n >= 3 && w.b - w.a >= 10)) { const l = L[L.length - 1]; if (l && w.a - l.b < 12) l.b = w.b; else L.push({ a: w.a, b: w.b }); }
  return L.map((w) => { const c = caps.filter((x) => x.start <= w.a + 0.3).pop(), d = caps.find((x) => x.end >= w.b); return zoomFrom(caps, Math.max(0, c && w.a - c.start < 4 ? c.start : w.a), Math.min(duration - 0.3, d && d.end - w.b < 4 ? d.end + 0.2 : w.b + 1)); }).filter((w) => w.from !== undefined);
}

// ---------------- 工程 → 引擎要的几个文件 ----------------
/** 句号对应的字幕；那句被删了就顺延到时间上的下一句 */
let order = null, orderKey = null;
export function setOrder(sentences) { order = sentences.slice().sort((a, b) => a.s - b.s).map((x) => x.i); orderKey = new Map(order.map((i, n) => [i, n])); }
export function capAt(caps, i) {
  const hit = caps.find((c) => c.i === i);
  if (hit) return hit;
  const n = orderKey?.get(i);
  if (n === undefined) return null;
  return caps.find((c) => orderKey.get(c.i) >= n) || caps[caps.length - 1] || null;
}

export function toEngine(p, sil) {
  setOrder(p.sentences);
  const e = edl(p, sil), num = new Map(e.caps.map((c, n) => [c.i, n + 1]));
  const at = (i) => { const c = capAt(e.caps, i); return c ? num.get(c.i) : null; };
  const conv = (list) => (list || []).map((o, n) => ({ ...o, _n: n, at: at(o.at) })).filter((o) => o.at);
  const byStart = (o) => e.caps[o.at - 1].start + (o.dt || 0);
  const sorted = (l) => conv(l).sort((a, b) => byStart(a) - byStart(b));
  const spans = (l) => (l || []).map((z, n) => ({ ...z, _n: n, from: at(z.from), to: at(z.to) })).filter((z) => z.from && z.to);
  const plan = { chapters: sorted(p.plan.chapters), cards: sorted(p.plan.cards), pops: sorted(p.plan.pops), bubbles: sorted(p.plan.bubbles), acts: sorted(p.plan.acts),
    zooms: spans(p.plan.zooms), ...(p.cfg.style?.layout === 'auto' ? { wides: spans(p.plan.wides) } : {}) };
  const H = p.cfg.hook || {}, hf = H.from && at(H.from), ht = H.to && at(H.to);
  const config = { ...p.cfg, video: p.base, cut: p.cut, follow: false, hook: { ...H, from: hf && ht ? Math.min(hf, ht) : null, to: hf && ht ? Math.max(hf, ht) : null } };
  return { config, plan, captions: e.caps.map((c, n) => ({ ...c, sid: c.i, i: n + 1 })), segments: { fps: p.fps, segments: e.segs, duration: e.duration } };
}

// ---------------- 成片样式 ----------------
/** 用户亲手改过哪些：换样式时这些不动。老工程没有记录，从现状推断 */
export const touchedOf = (c) => c.touched || { ip: !!c.ip && c.ip !== 'catboy', music: c.music !== undefined && c.music !== '内置', sfx: false, theme: [] }; // 2.0 分不清颜色是自动取的还是手改的：按没改过算，原来的颜色存进 autoTheme，换回蓝色课件就回来
/** 模板里和它自己那套样式不一样的，就是用户改过的 */
export const tplTouched = (c, K) => ({ ip: !!c.ip && c.ip !== K.ip, music: c.music !== undefined && JSON.stringify(c.music) !== JSON.stringify(K.music), sfx: !!c.sfx && (c.sfx.set !== K.sfx || !!Object.keys(c.sfx.over || {}).length), theme: c.theme && !c.theme.auto ? (c.skin ? ['main', 'main2', 'deep', 'ink', 'paper'] : ['main', 'main2', 'deep']).filter((k) => c.theme[k] && c.theme[k].toLowerCase() !== K.colors[k].toLowerCase()) : [] });
/** 换样式：配色、配乐、音效、小人一起换，用户改过的保留。直接改 c（工程的 cfg） */
export function setSkin(c, K) {
  if (c.theme && !c.touched && !c.theme.auto) c.theme.auto = true;
  const t = (c.touched = structuredClone(touchedOf(c))), old = c.theme; if (old?.auto) c.autoTheme = old; // 从原片取的颜色，换回蓝色课件时还用它
  if (K.id === 'blue' && !t.theme.length) c.theme = c.autoTheme || (old ? { ...K.colors } : null); else { c.theme = { ...K.colors }; for (const k of t.theme) if (old?.[k]) c.theme[k] = old[k]; }
  if (!t.ip) c.ip = K.ip; if (!t.music) c.music = K.music; if (!t.sfx) c.sfx = { ...c.sfx, set: K.sfx };
  if (!c.who) c.ip = 'none'; // 没有内置小人，没选自己的就不画
  c.skin = K.id; return c;
}

// ---------------- 画面几何（预览、草稿共用） ----------------
const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - 4 * (1 - x) ** 3); // = GSAP power2.inOut
/**
 * 镜头和画框怎么走，预览、成片、剪映草稿都用这一份。时间是正片秒数。
 * o = { zooms: [{t0,t1,x,y,s,full,in,out,path}], wides: [[t0,t1]], always: 全程铺满, panel, out }
 * 返回 { init, moves: [{t,d,…状态}], modes: [[起,止,'wide'|'full',进来几秒,出去几秒]] }；状态 = { X,Y,W,H 画框, f 0~1 离开平时多远, x,y,s 画面在画框里的位置和倍数, m 状态名 }
 */
export function stageOf({ zooms = [], wides = [], always, panel: P, out: O }) {
  const S = P.w / O.w, fitK = Math.min(1920 / P.w, 1080 / P.h), coverK = Math.max(1920 / P.w, 1080 / P.h), Z = zooms.slice().sort((a, b) => a.t0 - b.t0), D = 0.7;
  const wide = (t) => always || wides.some(([a, b]) => t >= a - 1e-6 && t < b - 1e-6);
  const view = (m, v) => {
    const W = m === 'side' ? P.w : m === 'full' ? 1920 : r3(P.w * fitK), H = m === 'side' ? P.h : m === 'full' ? 1080 : r3(P.h * fitK), k = (m === 'side' ? 1 : m === 'full' ? coverK : fitK) * (v?.s || 1);
    const put = (f, L, C) => (v ? Math.min(0, Math.max(L - C * k, L / 2 - f * S * k)) : (L - C * k) / 2);
    return { m, X: m === 'side' ? P.x : r3((1920 - W) / 2), Y: m === 'side' ? P.y : r3((1080 - H) / 2), W, H, f: m === 'side' ? 0 : 1, x: r3(put(v?.x, W, P.w)) + 0, y: r3(put(v?.y, H, P.h)) + 0, s: Math.round(k * 1e5) / 1e5 };
  };
  const E = [], put = (t, d) => E.push([Math.max(0, t), d]), joined = (n) => Z[n + 1] && Z[n + 1].t0 < Z[n].t1 + 0.9; // 下一处很近就直接移过去，不缩回来
  Z.forEach((z, n) => { put(z.t0, z.in ?? D); for (const q of z.path || []) if (q.t > 0 && z.t0 + q.t < z.t1) put(z.t0 + q.t, z.in ?? D); if (!joined(n)) put(z.t1, z.out ?? D); });
  if (!always) for (const [a, b] of wides) { put(a, D); put(b, D); }
  const at = (t) => {
    let n = -1; Z.forEach((z, i) => { if (z.t0 <= t + 1e-6) n = i; }); const z = n >= 0 && (joined(n) || t < Z[n].t1 - 1e-6) ? Z[n] : null, b = wide(t) ? 'wide' : 'side'; if (!z) return view(b);
    const q = (z.path || []).filter((p) => p.t > 0 && z.t0 + p.t <= t + 1e-6 && z.t0 + p.t < z.t1).pop(); return view(z.full ? 'full' : b, { s: z.s, ...z, ...q });
  };
  const init = view(wide(0) ? 'wide' : 'side'), moves = []; let last = init; E.sort((a, b) => a[0] - b[0]);
  E.forEach(([t, d], n) => { if (n && t - E[n - 1][0] < 1e-6 && moves.length && moves[moves.length - 1].t === r3(t)) return; const v = at(t); if (JSON.stringify(v) === JSON.stringify(last)) return; last = v; moves.push({ t: r3(t), d, ...v }); });
  moves.forEach((v, n) => { const nx = moves[n + 1]; if (nx) v.d = r3(Math.min(v.d, nx.t - v.t)); }); // 前一步没走完就要走下一步的，走快一点
  const modes = []; let m = init.m, a = 0, din = 0; for (const v of [...moves, { t: Infinity, d: 0, m: '' }]) if (v.m !== m) { if (m !== 'side') modes.push([a, v.t, m, din, v.d]); m = v.m; a = v.t; din = v.d; }
  return { init, moves, modes };
}
/** 一处放大（或它的某个点）在素材上看得到多大一块，素材像素。全屏放大按 16:9，普通的按画框比例 */
export function regionOf(z, s, P, O) { const S = P.w / O.w, k = z.full ? Math.max(1920 / P.w, 1080 / P.h) * s * S : s * S; return z.full ? { w: Math.min(O.w, 1920 / k), h: Math.min(O.h, 1080 / k) } : { w: P.w / k, h: P.h / k }; }
/** 某一刻是哪种状态 */
export const modeAt = (st, t) => st.modes.find(([a, b]) => t >= a && t < b)?.[2] || 'side';
/** 一句字幕要不要用铺满时的样子（带底板）：只要有一段落在铺满、或画框还没收回来的时候就要 */
export const capFs = (st, s, e) => st.modes.some(([a, b, , , dn]) => Math.min(e, b + dn * 0.6) - Math.max(s, a) > 0.1);
/** 某一刻的画框和镜头，和 gen.mjs 的时间线一致 */
export function camAt(st, t) {
  let cur = st.init;
  for (const v of st.moves) { if (t <= v.t && !(t === v.t && !v.d)) break; const k = v.d ? inOut(Math.min(1, (t - v.t) / v.d)) : 1, o = cur; cur = { m: v.m }; for (const q of ['X', 'Y', 'W', 'H', 'f', 'x', 'y', 's']) cur[q] = o[q] + (v[q] - o[q]) * k; }
  return cur;
}
/** 浮在录屏上的东西什么时候看得见：平时一直在；铺满时只在 starts 之后浮 4.5 秒；全屏放大时藏起来。返回 [[时间, 0|1]]，只有要变的时候才有 */
export function floats(st, starts, dur, hold = 4.5) {
  const on = (t) => { const m = modeAt(st, t); return m === 'side' ? 1 : m === 'full' ? 0 : starts.some((s) => t >= s - 1e-6 && t < s + hold) ? 1 : 0; };
  const T = [...new Set([0, ...st.modes.flatMap(([a, b]) => [a, b]), ...starts, ...starts.map((s) => s + hold)].filter((t) => t >= 0 && t < dur).map(r3))].sort((a, b) => a - b);
  const out = []; let v = 1; for (const t of T) { const n = on(t); if (n !== v) { out.push([t, n]); v = n; } } return out;
}
/** 章节、字卡在 a~b 之间真正看得见的几段：[[起, 止, 状态]]；starts 同 floats */
export function shown(st, starts, dur, a, b) {
  const F = floats(st, starts, dur), on = (t) => F.filter(([q]) => q <= t + 1e-6).pop()?.[1] ?? 1, out = [];
  const Q = [...new Set([a, b, ...F.map(([t]) => t), ...st.modes.flatMap(([x, y]) => [x, y])].filter((t) => t >= a && t <= b).map(r3))].sort((x, y) => x - y);
  for (let n = 0; n + 1 < Q.length; n++) { if (!on(Q[n])) continue; const m = modeAt(st, Q[n]), l = out[out.length - 1]; if (l && l[1] === Q[n] && l[2] === m) l[1] = Q[n + 1]; else out.push([Q[n], Q[n + 1], m]); }
  return out.filter(([x, y]) => y - x > 0.3);
}
/** 某种裁法在画框里占的位置（和 cut.py 的补边一致），单位：画框像素 */
export function fitBox(crop, out, panel) {
  const S = panel.w / out.w, a = crop[2] / crop[3], A = out.w / out.h;
  if (Math.abs(a - A) < 0.01) return { x: 0, y: 0, w: panel.w, h: panel.h };
  if (a > A) { const h = Math.round(out.w / a / 2) * 2; return { x: 0, y: Math.floor((out.h - h) / 2) * S, w: panel.w, h: h * S }; }
  const w = Math.round(out.h * a / 2) * 2; return { x: Math.floor((out.w - w) / 2) * S, y: 0, w: w * S, h: panel.h };
}
export function cropsOf(p) {
  const cb = +p.cfg.screen_crop_bottom || 0;
  return p.layout.segments.map((s) => { let [x, y, w, h] = s.crop; if (s.mode === 'screen' && cb) h -= cb + (h - cb) % 2; return { s: s.s, e: s.e, crop: [x, y, w, h] }; });
}
/** 画面自带的字幕，裁剪之后还看得见吗 */
export const burnShown = (p) => !!p.burn && p.layout.segments.some((s) => { const [, y, , h] = s.crop, [, b, , k] = p.burn.box; return Math.min(y + h, b + k) - Math.max(y, b) > k * 0.5; });
