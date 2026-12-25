// 剪映草稿：解密 / 写明文草稿 / 把改过的草稿读回工程
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { edl, setOrder, anchor, r3, srcToOut, outToSrc, camAt, fitBox, cropsOf, modeAt, shown, capFs } from './core.mjs';

const US = 1e6, us = (t) => Math.round(t * US), uid = () => crypto.randomUUID().replace(/-/g, '');
const fr = (t) => Math.round(Math.round(t * 30) * US / 30); // 对齐到 30 帧，剪映打开时不会再挪

/** 读草稿 JSON，明文直接读，剪映 6 加密的本地解密（格式见 AI-Memory《剪映草稿脚本生成》） */
export function readDraft(p) {
  if (fs.statSync(p).isDirectory()) p = path.join(p, 'draft_content.json');
  if (!fs.existsSync(p)) throw new Error('这个文件夹里没有 draft_content.json，不是剪映草稿');
  const s = fs.readFileSync(p, 'utf8').trim();
  if (s.startsWith('{')) return { json: JSON.parse(s), encrypted: false };
  const KO = [0x00, 0x07, 0x14, 0x21, 0x28, 0x2F, 0x3B, 0x42], NO = [0x4C, 0x59, 0x63, 0x7F];
  const key = Buffer.from(KO.map((o) => s.substr(o, 4)).join(''), 'latin1'), nonce = Buffer.from(NO.map((o) => s.substr(o, 4)).join(''), 'latin1');
  const drop = new Set(); for (const o of [...KO, ...NO]) for (let i = 0; i < 4; i++) drop.add(o + i);
  try {
    const buf = Buffer.from([...s].filter((_, i) => !drop.has(i)).join(''), 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', key, nonce);
    d.setAuthTag(buf.subarray(buf.length - 16));
    return { json: JSON.parse(Buffer.concat([d.update(buf.subarray(0, buf.length - 16)), d.final()]).toString('utf8')), encrypted: true };
  } catch { throw new Error('解不开这个草稿：剪映可能升级后换了加密格式（目前实测支持 6.0.0）'); }
}
/** 和 readDraft 相反，只用于测试解密是否可逆 */
export function encryptDraft(txt) {
  const rnd = () => crypto.randomBytes(24).toString('base64').replace(/[+/=]/g, 'A').slice(0, 32);
  const k = rnd(), n = rnd().slice(0, 16), c = crypto.createCipheriv('aes-256-gcm', Buffer.from(k), Buffer.from(n));
  let s = Buffer.concat([c.update(txt, 'utf8'), c.final(), c.getAuthTag()]).toString('base64');
  const ins = [...[0x00, 0x07, 0x14, 0x21, 0x28, 0x2F, 0x3B, 0x42].map((o, i) => [o, k.substr(i * 4, 4)]), ...[0x4C, 0x59, 0x63, 0x7F].map((o, i) => [o, n.substr(i * 4, 4)])].sort((a, b) => a[0] - b[0]);
  for (const [o, v] of ins) s = s.slice(0, o) + v + s.slice(o);
  return s;
}

export function draftRoot() {
  const f = path.join(process.env.LOCALAPPDATA || '', 'JianyingPro/User Data/Config/globalSetting');
  try { const m = fs.readFileSync(f, 'utf8').match(/currentCustomDraftPath=(.+)/); if (m) { const d = m[1].trim().replace(/\\\\/g, '\\'); if (fs.existsSync(d)) return d; } } catch {}
  const d = path.join(process.env.LOCALAPPDATA || '', 'JianyingPro/User Data/Projects/com.lveditor.draft');
  return fs.existsSync(d) ? d : null;
}
export function listDrafts(root) {
  if (!root || !fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'draft_content.json')))
    .map((d) => ({ name: d.name, dir: path.join(root, d.name), time: fs.statSync(path.join(root, d.name, 'draft_content.json')).mtimeMs })).sort((a, b) => b.time - a.time);
}

// ---------------- 写草稿 ----------------
const CROP0 = [0, 0, 1, 1];
class Draft {
  constructor(w = 1920, h = 1080) {
    this.w = w; this.h = h; this.end = 0; this.tracks = [];
    this.m = {}; for (const k of 'ai_translates audio_balances audio_effects audio_fades audio_track_indexes audios beats canvases chromas color_curves digital_humans drafts effects flowers green_screens handwrites hsl images log_color_wheels loudnesses manual_deformations masks material_animations material_colors multi_language_refs placeholders plugin_effects primary_color_wheels realtime_denoises shapes smart_crops smart_relights sound_channel_mappings speeds stickers tail_leaders text_templates texts time_marks transitions video_effects video_trackings videos vocal_beautifys vocal_separations'.split(' ')) this.m[k] = [];
  }
  track(type, name) { const t = { attribute: 0, flag: 0, id: crypto.randomUUID(), is_default_name: false, name, type, segments: [] }; this.tracks.push(t); return t; }
  video(file, w, h, dur, crop = CROP0) {
    const [l, t, r, b] = crop, id = uid(), photo = dur === null;
    this.m.videos.push({ audio_fade: null, category_id: '', category_name: 'local', check_flag: 63487, crop: { upper_left_x: l, upper_left_y: t, upper_right_x: r, upper_right_y: t, lower_left_x: l, lower_left_y: b, lower_right_x: r, lower_right_y: b }, crop_ratio: 'free', crop_scale: 1.0, duration: photo ? 10800000000 : us(dur), height: h, id, local_material_id: '', material_id: id, material_name: path.basename(file), media_path: '', path: file, type: photo ? 'photo' : 'video', width: w });
    return { id, w: w * (r - l), h: h * (b - t) };
  }
  audio(file, dur) { const id = uid(); this.m.audios.push({ app_id: 0, category_id: '', category_name: 'local', check_flag: 3, copyright_limit_type: 'none', duration: us(dur), effect_id: '', formula_id: '', id, local_material_id: id, music_id: id, name: path.basename(file), path: file, source_platform: 0, type: 'extract_music', wave_points: [] }); return { id }; }
  seg(track, mat, a, b, o = {}) {
    const A = fr(a), B = fr(b); if (B <= A) return null;
    const sp = { curve_speed: null, id: uid(), mode: 0, speed: 1.0, type: 'speed' }; this.m.speeds.push(sp);
    const refs = [sp.id], text = track.type === 'text', aud = track.type === 'audio';
    if (o.anim) { const id = uid(); this.m.material_animations.push({ id, type: 'sticker_animation', multi_language_current: 'none', animations: o.anim }); refs.push(id); }
    const s = { enable_adjust: true, enable_color_correct_adjust: false, enable_color_curves: true, enable_color_match_adjust: false, enable_color_wheels: true, enable_lut: true, enable_smart_color_adjust: false, last_nonzero_volume: 1.0, reverse: false, track_attribute: 0, track_render_index: 0, visible: true, id: uid(), material_id: mat.id,
      target_timerange: { start: A, duration: B - A }, common_keyframes: [], keyframe_refs: [], source_timerange: text ? null : { start: us(o.src || 0), duration: B - A }, speed: 1.0, volume: o.volume ?? 1.0, extra_material_refs: refs, is_tone_modify: false,
      clip: aud ? null : { alpha: o.alpha ?? 1.0, flip: { horizontal: false, vertical: false }, rotation: 0.0, scale: { x: o.scale ?? 1, y: o.scale ?? 1 }, transform: { x: o.x ?? 0, y: o.y ?? 0 } }, uniform_scale: { on: true, value: 1.0 }, render_index: 0 };
    if (!text) s.hdr_settings = aud ? null : { intensity: 1.0, mode: 1, nits: 1000 };
    const kf = (type, list) => s.common_keyframes.push({ id: uid(), keyframe_list: list.map(([t, v]) => ({ curveType: 'Line', graphID: '', left_control: { x: 0, y: 0 }, right_control: { x: 0, y: 0 }, id: uid(), time_offset: us(t), values: [v] })), material_id: '', property_type: type });
    if (o.kf) { kf('KFTypeScaleX', o.kf.map((k) => [k.t, k.s])); kf('KFTypePositionX', o.kf.map((k) => [k.t, k.x])); kf('KFTypePositionY', o.kf.map((k) => [k.t, k.y])); }
    if (o.fade) { const n = (B - A) / US, [x, y] = [].concat(o.fade, o.fade).slice(0, 2).map((f) => Math.min(f, n / 2)), L = [[0, x ? 0 : 1], [x, 1], [n - y, 1], [n, y ? 0 : 1]]; kf('KFTypeAlpha', L.filter(([t], i) => !i || t > L[i - 1][0])); } // 淡入淡出多久：一个数，或者 [进, 出]
    track.segments.push(s); this.end = Math.max(this.end, B);
    return s;
  }
  /** 把一个矩形图放到画布像素位置 */
  place(mat, x, y, w, h) { const fit = Math.min(this.w / mat.w, this.h / mat.h); return { scale: w / (mat.w * fit), x: (x + w / 2 - this.w / 2) / (this.w / 2), y: (this.h / 2 - (y + h / 2)) / (this.h / 2) }; }
  text(str, px, color, o = {}) {
    const c = [1, 3, 5].map((i) => parseInt(color.substr(i, 2), 16) / 255), id = uid();
    const st = (range, col) => ({ fill: { alpha: 1.0, content: { render_type: 'solid', solid: { alpha: 1.0, color: col } } }, range, size: r3(px / PX_PER_SIZE), bold: o.bold !== false, italic: false, underline: false, strokes: [], font: o.font ? { id: '', path: o.font } : undefined });
    const styles = [];
    if (o.hl?.length) {
      const hc = [1, 3, 5].map((i) => parseInt(o.hlColor.substr(i, 2), 16) / 255); let p = 0;
      for (const [a, b] of o.hl) { if (a > p) styles.push(st([p, a], c)); styles.push(st([a, b], hc)); p = b; }
      if (p < str.length) styles.push(st([p, str.length], c));
    } else styles.push(st([0, str.length], c));
    this.m.texts.push({ id, content: JSON.stringify({ styles, text: str }), typesetting: 0, alignment: o.align ?? 1, letter_spacing: 0.0, line_spacing: 0.02, line_feed: 1, line_max_width: 0.95, force_apply_line_max_width: false, check_flag: 7, type: o.subtitle ? 'subtitle' : 'text', global_alpha: 1.0,
      ...(o.bg ? { background_style: 1, background_color: o.bg.color, background_alpha: r3(o.bg.alpha), background_round_radius: o.bg.r ? 0.3 : 0, background_width: 0.14, background_height: 0.14, background_horizontal_offset: 0, background_vertical_offset: 0 } : {}) }); // bg：字幕条（极简全屏）
    return { id };
  }
  json() {
    const plat = { app_id: 3704, app_source: 'lv', app_version: '5.9.0', os: 'windows' };
    const tracks = this.tracks.filter((t) => t.segments.length);
    tracks.forEach((t, n) => t.segments.forEach((s) => { s.render_index = t.type === 'audio' ? 0 : n; }));
    return { canvas_config: { width: this.w, height: this.h, ratio: 'original' }, color_space: 0,
      config: { adjust_max_index: 1, attachment_info: [], combination_max_index: 1, export_range: null, extract_audio_last_index: 1, lyrics_recognition_id: '', lyrics_sync: true, lyrics_taskinfo: [], maintrack_adsorb: true, material_save_mode: 0, multi_language_current: 'none', multi_language_list: [], multi_language_main: 'none', multi_language_mode: 'none', original_sound_last_index: 1, record_audio_last_index: 1, sticker_max_index: 1, subtitle_keywords_config: null, subtitle_recognition_id: '', subtitle_sync: true, subtitle_taskinfo: [], system_font_list: [], video_mute: false, zoom_info_params: null },
      cover: null, create_time: 0, duration: this.end, extra_info: null, fps: 30, free_render_index_mode_on: false, group_container: null, id: crypto.randomUUID().toUpperCase(), keyframe_graph_list: [],
      keyframes: { adjusts: [], audios: [], effects: [], filters: [], handwrites: [], stickers: [], texts: [], videos: [] }, last_modified_platform: plat, platform: plat, materials: this.m, mutable_config: null, name: '', new_version: '110.0.0', relationships: [], render_index_track_mode_on: false, retouch_cover: null, source: 'default', static_cover_image_path: '', time_marks: null, tracks, update_time: 0, version: 360000 };
  }
}
/** 剪映字号 1 ≈ 多少像素高（1920×1080 画布，2026-12-23 用剪映 6.0 截图量的） */
const PX_PER_SIZE = 11;

const META = (dur) => ({ cloud_package_completed_time: '', draft_cloud_capcut_purchase_info: '', draft_cloud_last_action_download: false, draft_cloud_materials: [], draft_cloud_purchase_info: '', draft_cloud_template_id: '', draft_cloud_tutorial_info: '', draft_cloud_videocut_purchase_info: '', draft_cover: '', draft_deeplink_url: '', draft_enterprise_info: { draft_enterprise_extra: '', draft_enterprise_id: '', draft_enterprise_name: '', enterprise_material: [] }, draft_fold_path: '', draft_id: crypto.randomUUID().toUpperCase(), draft_is_ai_packaging_used: false, draft_is_ai_shorts: false, draft_is_ai_translate: false, draft_is_article_video_draft: false, draft_is_from_deeplink: 'false', draft_is_invisible: false, draft_materials: [0, 1, 2, 3, 6, 7, 8].map((type) => ({ type, value: [] })), draft_materials_copied_info: [], draft_name: '', draft_new_version: '', draft_removable_storage_device: '', draft_root_path: '', draft_segment_extra_info: [], draft_type: '', tm_draft_cloud_completed: '', tm_draft_cloud_modified: 0, tm_draft_removed: 0, tm_duration: dur });

/**
 * 写草稿。A = { p, eng(toEngine 结果), T(timing.json), img 和 tx(art.mjs 截的底图、量的文字位置), bgm, sfxDir, ip, gain, root, name }
 * 返回 { dir, map }：map 记住每个片段对应工程里的什么，读回时用
 */
export function writeDraft(A) {
  const { p, eng, T, img } = A, P = T.panel, D = new Draft(), map = {}, IN = T.INTRO, M = T.MAIN;
  const note = (s, v) => { if (s) map[s.id] = v; };
  const imgOf = (k) => { const i = img[k]; i.mat ||= D.video(i.file, i.w, i.h, null); return i; };
  const put = (tr, k, a, b, o = {}) => { if (!img[k]) return null; const i = imgOf(k); return D.seg(tr, i.mat, a, b, { ...D.place(i.mat, i.x, i.y, i.cw, i.ch), ...o }); };
  const S = eng.segments.segments, crops = cropsOf(p), cropMat = new Map(), W = p.vinfo.w, H = p.vinfo.h, caps = eng.captions;

  // 主轨：片头底图 + 正片片段 + 片尾底图（主轨磁吸，在剪映里删一段后面会自动跟上）
  const main = D.track('video', '正片');
  const t1 = img.hookbg ? T.HOOK_LEAD + T.hookDur : 0; // 片头底图：钩子一张、标题一张
  if (IN > 0) { if (t1) put(main, 'hookbg', 0, t1); put(main, 'intro', t1, IN); }
  const cam = T.cam;
  for (const g of S) for (const c of crops) {
    const a = Math.max(g.src, c.s), b = Math.min(g.end, c.e);
    if (b - a < 0.5 / p.fps) continue;
    const key = c.crop.join();
    if (!cropMat.has(key)) cropMat.set(key, D.video(p.base, W, H, p.dur, [c.crop[0] / W, c.crop[1] / H, (c.crop[0] + c.crop[2]) / W, (c.crop[1] + c.crop[3]) / H]));
    const mat = cropMat.get(key), box = fitBox(c.crop, p.layout.out, P), o = g.out + a - g.src, len = b - a;
    const at = (t) => { const k = camAt(cam, t); const q = D.place(mat, k.X + k.x + box.x * k.s, k.Y + k.y + box.y * k.s, box.w * k.s, box.h * k.s); return { t: r3(t - o), s: q.scale, x: q.x, y: q.y }; };
    const times = [o, o + len];
    for (const v of cam.moves) for (let k = 0, n = v.d ? Math.max(4, Math.round(v.d / 0.175)) : 1; k <= n; k++) { const t = v.d ? v.t + (k * v.d) / n : v.t - (1 - k) / 30; if (t > o + 0.02 && t < o + len - 0.02) times.push(t); }
    const ks = [...new Set(times.map(r3))].sort((x, y) => x - y).map(at), base = ks[0];
    const moving = ks.some((k) => Math.abs(k.s - base.s) > 1e-4 || Math.abs(k.x - base.x) > 1e-4 || Math.abs(k.y - base.y) > 1e-4);
    note(D.seg(main, mat, IN + o, IN + o + len, { src: a, volume: A.gain, scale: base.s, x: base.x, y: base.y, kf: moving ? ks : null }), { k: 'main' });
  }
  if (T.OUTRO > 0) put(main, 'outro', IN + M, T.TOTAL);

  // 画框（中间挖空的底图，放大时多出来的画面会被它挡住）、侧栏、字卡、转场、金句
  const frame = D.track('video', '画框'), frameW = D.track('video', '铺满时的底'), box = D.track('video', '侧栏底'), cardT = D.track('video', '字卡底'), over = D.track('video', '转场和金句底');
  { // 录屏放大到铺满时底图淡出，缩回来再淡入
    const away = cam.modes.reduce((L, [a, b, , i, o]) => { const l = L[L.length - 1]; if (l && l[1] === a) { l[1] = b; l[3] = o; } else L.push([a, b, i, o]); return L; }, []); let t = 0, f = 0;
    for (const [a, b, i, o] of away) { if (a + i > t) put(frame, 'frame', IN + t, IN + a + i, { fade: [f, i] }); t = b; f = o; } if (t < M) put(frame, 'frame', IN + t, IN + M, { fade: [f, 0] });
    if (img.framew) { let last = 0; for (const [a, b, m, i, o] of cam.modes) if (m === 'wide') { const s = Math.max(last, a), e = Math.min(M, b < M ? b + o : M); put(frameW, 'framew', IN + s, IN + e, { fade: [i, b < M ? o : 0] }); last = e; } }
  }
  const tx = new Map(), lane = (name) => { if (!tx.has(name)) tx.set(name, D.track('text', name)); return tx.get(name); };
  const FONT = A.font;
  /** 放一条文字；m 是从真实画面量来的 { x, y, size, color, bold, hl, bg }，画面里没有这行字就不放 */
  const put2 = (name, str, m, a, b, ref, o = {}) => {
    if (!str || !m) return null;
    let size = m.size; // 草稿里的字体和成片不同，可能更宽：成片里折了行的照样折行，一行的缩小到原来那么宽
    if (o.fit && m.rows > 1) { const L = wrap(str, (m.w / size) * 1.03, em), nl = L.map((_, n) => L.slice(0, n + 1).join('').length), sh = (i) => i + nl.filter((x) => x <= i).length; if (o.hl) o = { ...o, hl: o.hl.map(([x, y]) => [sh(x), sh(y - 1) + 1]) }; str = L.join('\n'); } else if (o.fit) size *= Math.min(1, (m.w * 1.06) / (em(str) * size));
    const s = D.seg(lane(name), D.text(str, size, m.color, { font: FONT, bold: m.bold, hlColor: m.hl || m.color, bg: m.bg, ...o }), a, b, { x: (m.x - 960) / 960, y: (540 - m.y) / 540, fade: o.fade });
    note(s, { ...ref, text: str, t: a }); return s;
  };
  const em = (s) => [...String(s)].reduce((w, ch) => w + (/[⺀-￿]/.test(ch) ? 1 : ch === ' ' ? 0.3 : /[A-Z]/.test(ch) ? 0.68 : 0.58), 0);
  const tm = (k, f) => A.tx[k]?.[f], hlOf = (s) => (RX ? [...s.matchAll(RX)].map((m) => [m.index, m.index + m[0].length]) : []);
  const HL = (p.cfg.highlight || []).slice().sort((a, b) => b.length - a.length).filter(Boolean).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const RX = HL.length ? new RegExp(HL.join('|'), 'g') : null;
  const st = (o) => caps[o.at - 1].start + (o.dt || 0), side = p.cfg.style?.side !== false;
  const chs = eng.plan.chapters, N = chs.length;
  // 覆盖类卡片放同一轨，后一张开始时前一张让位
  const overs = [], covers = [], stOf = (o) => r3(st(o));
  chs.forEach((c, n) => { const t = n === 0 ? 0 : Math.max(0, st(c) - 0.35); overs.push({ t, d: 2.7, key: 'wipe' + n, c, n }); });
  eng.plan.pops.forEach((q, n) => overs.push({ t: st(q) + 0.05, d: 2.5, key: 'pop' + n, q }));
  overs.sort((a, b) => a.t - b.t).forEach((o, k) => {
    const a = IN + o.t, b = IN + Math.min(o.t + o.d, overs[k + 1]?.t ?? 1e9, M);
    if (b - a < 0.2) return;
    if (img[o.key]) covers.push({ a, b, x: img[o.key].x, y: img[o.key].y, w: img[o.key].cw, h: img[o.key].ch });
    note(put(over, o.key, a, b, { fade: 0.2 }), o.c ? { k: 'chapT', st: stOf(o.c), n: o.c._n, t: a } : { k: 'popT', st: stOf(o.q), n: o.q._n, t: a });
    if (o.c) {
      put2('转场小字', tm(o.key, 'no')?.str, tm(o.key, 'no'), a, b, { k: 'x' }, { fade: 0.2 });
      put2('大字', o.c.title, tm(o.key, 'title'), a, b, { k: 'chap', st: stOf(o.c), n: o.c._n, f: 'title' }, { fade: 0.2, fit: true });
      put2('大字副题', o.c.sub, tm(o.key, 'sub'), a, b, { k: 'chap', st: stOf(o.c), n: o.c._n, f: 'sub' }, { fade: 0.2 });
    } else {
      put2('大字', o.q.a, tm(o.key, 'a'), a, b, { k: 'pop', st: stOf(o.q), n: o.q._n, f: 'a' }, { fade: 0.15, fit: true });
      put2('大字副题', o.q.b, tm(o.key, 'b'), a, b, { k: 'pop', st: stOf(o.q), n: o.q._n, f: 'b' }, { fade: 0.15 });
    }
  });
  // 杂志、极简的转场和金句会盖住侧栏，剪映里文字总在图片上面，所以被盖住的那段时间不放侧栏文字
  const open = (m, a, b) => {
    let L = [[a, b]];
    if (m) for (const c of covers) if (m.x > c.x && m.x < c.x + c.w && m.y > c.y && m.y < c.y + c.h) L = L.flatMap(([x, y]) => (c.b <= x || c.a >= y ? [[x, y]] : [[x, c.a], [c.b, y]].filter(([p, q]) => q - p > 0.3)));
    return L;
  };
  const mid = (i) => i && { x: i.x + i.cw / 2, y: i.y + i.ch / 2 };
  const sideText = (name, str, m, a, b, ref, o) => { for (const [x, y] of open(m, a, b)) put2(name, str, m, x, y, ref, o); };
  if (side) {
    const cs = chs.map((c, n) => (n ? Math.max(0, st(c) - 0.2) : 0));
    chs.forEach((c, n) => { for (const [x0, y0, mode] of shown(cam, cs.map((t) => r3(t + 2.6)), M, cs[n], n + 1 < N ? cs[n + 1] : M)) {
      const a = IN + x0, b = IN + y0, k = 'chap' + n + (mode === 'side' ? '' : 'w'); for (const [x, y] of open(mid(img[k]), a, b)) put(box, k, x, y);
      sideText('章节号', tm(k, 'no')?.str.replace(/\s+/g, ' '), tm(k, 'no'), a, b, { k: 'x' });
      sideText('章节名', c.title, tm(k, 'title'), a, b, { k: 'chap', st: stOf(c), n: c._n, f: 'title' });
      sideText('章节说明', c.sub, tm(k, 'sub'), a, b, { k: 'chap', st: stOf(c), n: c._n, f: 'sub' });
    } });
    const ks = eng.plan.cards;
    const k0 = ks.map((k) => st(k) + 0.15);
    ks.forEach((k, n) => { for (const [x0, y0, mode] of shown(cam, k0, M, k0[n], Math.min(k0[n + 1] ?? M, k0[n] + (k.dur || T.cardDur || 1e9)))) {
      const a = IN + x0, b = IN + y0, key = 'card' + n + (mode === 'side' ? '' : 'w');
      for (const [x, y] of open(mid(img[key]), a, b)) note(put(cardT, key, x, y, { fade: 0.15 }), { k: 'cardT', st: stOf(k), n: k._n, t: x });
      const m = tm(key, 'sub'), lines = m ? wrap(k.sub || '', (m.rows > 1 ? m.w * 1.03 : m.bw) / m.size, em) : [''];
      sideText('字卡标题', k.title, tm(key, 'title'), a, b, { k: 'card', st: stOf(k), n: k._n, f: 'title' }, { fade: 0.15 });
      sideText('字卡说明', lines.join('\n'), m, a, b, { k: 'card', st: stOf(k), n: k._n, f: 'sub' }, { align: 0, fade: 0.15 });
    } });
  }

  // 逐句字幕；靠左排的样式按字数算中心，长短句的开头才对得齐
  const mS = tm('cap', 'text'), mF = tm('capfs', 'text'), capM = (s, m0) => (m0?.left != null ? { ...m0, x: m0.left + (em(s) * m0.size) / 2 } : m0);
  if (p.cfg.captions !== false) caps.forEach((c, n) => {
    const nx = caps[n + 1]; let e = c.end + 0.25; if (nx && nx.start - c.end < 0.7) e = nx.start; if (nx) e = Math.min(e, nx.start);
    const a = Math.max(0, c.start - 0.04); e = Math.min(M, Math.max(c.start + 0.3, e)); if (nx) e = Math.min(e, nx.start - 0.04);
    put2('字幕', c.text, capM(c.text, capFs(cam, a, e) ? mF : mS), IN + a, IN + e, { k: 'cap', i: c.sid, a: r3(a), e: r3(e) }, { subtitle: true, hl: hlOf(c.text) });
  });

  // 片头：钩子逐句 + 标题
  const cfg = p.cfg, H0 = cfg.hook || {};
  if (IN > 0) {
    const hook = caps.filter((c) => T.hookDur > 0 && eng.config.hook.from && c.i >= eng.config.hook.from && c.i <= eng.config.hook.to), ts = T.HOOK_LEAD + T.hookDur;
    if (img.title) put(D.track('video', '片头装饰'), 'title', ts, IN, { fade: 0.2 });
    if (hook.length) put2('片头小字', H0.lead, tm('hook0', 'q'), 0.15, ts, { k: 'cfg', f: 'hook.lead' });
    hook.forEach((c, n) => { const a = T.HOOK_LEAD + c.start - T.hookSrc, b = n + 1 < hook.length ? T.HOOK_LEAD + hook[n + 1].start - T.hookSrc : ts; put2('片头大字', c.text, tm('hook' + n, 'text'), a, b, { k: 'hookcap' }, { hl: hlOf(c.text), fit: true }); });
    put2('片头小字', cfg.kicker, tm('title', 'a'), ts, IN, { k: 'cfg', f: 'kicker' }, { fade: 0.2 });
    put2('片头大字', cfg.title, tm('title', 'b'), ts, IN, { k: 'cfg', f: 'title' }, { fade: 0.2, fit: true });
    const tg = tm('title', 'c'); put2('片头标签', (cfg.tags || []).join('  ·  '), tg && { ...tg, size: 36, color: (tm('title', 'i') || tg).color, bold: true, bg: tm('title', 'i')?.bg }, ts, IN, { k: 'cfg', f: 'tags' }, { fade: 0.2 });
    put2('片头机构', cfg.org, tm('title', 'd'), ts, IN, { k: 'cfg', f: 'org' }, { fade: 0.2 });
    // 钩子原声：用同一条原片的声音
    if (T.hookDur > 0) { const ha = D.track('audio', '钩子原声'); for (const g of S) { const a = Math.max(g.out, T.hookSrc), b = Math.min(g.out + g.end - g.src, T.hookSrc + T.hookDur); if (b - a > 0.03) D.seg(ha, A.voiceMat ||= D.audio(p.base, p.dur), T.HOOK_LEAD + a - T.hookSrc, T.HOOK_LEAD + b - T.hookSrc, { src: g.src + a - g.out, volume: A.gain }); } }
  }
  if (T.OUTRO > 0) {
    const O = cfg.outro || {}, t = IN + M;
    put2('片头大字', O.title || '本课要点', tm('outro', 'h'), t + 0.3, T.TOTAL, { k: 'cfg', f: 'outro.title' });
    A.points.forEach(([, a, b], n) => { const s = t + 0.9 + n * 0.7; put2(`要点${n + 1}`, a, tm('outro', 'a' + n), s, T.TOTAL, { k: 'cfg', f: `outro.points.${n}.1` }); put2(`要点说明${n + 1}`, b, tm('outro', 'b' + n), s, T.TOTAL, { k: 'cfg', f: `outro.points.${n}.2` }); });
    put2('片尾任务', O.task, tm('outro', 'task'), t + 4.2, T.TOTAL, { k: 'cfg', f: 'outro.task' }, { fit: true });
    put2('片尾结束语', O.end, tm('outro', 'end'), t + 5, T.TOTAL, { k: 'cfg', f: 'outro.end' }, { fit: true });
  }

  // 小人（带透明通道的 mov）和气泡
  if (A.ip) { const m = D.video(A.ip.file, A.ip.w, A.ip.h, A.ip.dur); const tr = D.track('video', '小人'), dx = T.flip ? 1920 - 2 * A.ip.x - A.ip.w : 0; for (const [a, b, d] of dx ? [[0, IN, 0], [IN, IN + M, dx], [IN + M, T.TOTAL, 0]] : [[0, T.TOTAL, 0]]) if (b - a > 0.05) D.seg(tr, m, a, Math.min(b, A.ip.dur), { src: a, ...D.place(m, A.ip.x + d, A.ip.y, A.ip.w, A.ip.h), volume: 0 }); } // 字卡在左时，正片里小人也在左边
  if (p.cfg.ip !== 'none' && eng.plan.bubbles.length) {
    const bt = D.track('video', '气泡底'); let last = -9;
    eng.plan.bubbles.forEach((b, n) => { const a = IN + st(b) + 0.25; if (a < last || modeAt(cam, st(b) + 1) !== 'side') return; last = a + 2.6; note(put(bt, 'bub' + n, a, a + 2.6, { fade: 0.15 }), { k: 'bubT', st: stOf(b), n: b._n, t: a }); put2('气泡字', b.text, tm('bub' + n, 'text'), a, a + 2.6, { k: 'bub', st: stOf(b), n: b._n, f: 'text' }, { fade: 0.15 }); });
  }
  if (A.bgm) D.seg(D.track('audio', '配乐'), D.audio(A.bgm, T.TOTAL), 0, T.TOTAL);
  const lanes = [];
  const mats = {};
  for (const [t, f, v, d] of T.sfx.slice().sort((a, b) => a[0] - b[0])) {
    let L = lanes.find((l) => l.end <= t); if (!L) { L = { end: 0, tr: D.track('audio', '音效' + (lanes.length + 1)) }; lanes.push(L); }
    const len = Math.min(d, A.sfxDur[f] ?? d); mats[f] ||= D.audio(path.join(A.sfxDir, f + '.mp3'), A.sfxDur[f] ?? d);
    D.seg(L.tr, mats[f], t, Math.min(t + len, T.TOTAL), { volume: v }); L.end = t + len + 0.05;
  }

  return { ...put1(D, A.root, A.name), map };
}
function put1(D, root, name) {
  const dir = path.join(root, name), json = D.json(); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'draft_content.json'), JSON.stringify(json));
  fs.writeFileSync(path.join(dir, 'draft_meta_info.json'), JSON.stringify(META(0), null, 1));
  return { dir, json };
}
/** 只放一条原片的草稿，给用户在剪映里识别字幕用。返回草稿文件夹 */
export function plainDraft({ file, w, h, dur, root, name }) {
  const k = Math.max(w, h) > 1920 ? 1920 / Math.max(w, h) : 1, D = new Draft(Math.round((w * k) / 2) * 2, Math.round((h * k) / 2) * 2); D.seg(D.track('video', '原片'), D.video(file, w, h, dur), 0, dur);
  return put1(D, root, name).dir;
}
function wrap(s, w, em) { const out = ['']; for (const ch of s) { if (em(out[out.length - 1] + ch) > w) out.push(''); out[out.length - 1] += ch; } return out; }

// ---------------- 读草稿 ----------------
const textIn = (J, s) => { const m = J.materials.texts.find((x) => x.id === s.material_id); if (!m) return ''; try { return JSON.parse(m.content).text || ''; } catch { return m.content.replace(/<[^>]+>/g, '').replace(/^\[|\]$/g, ''); } };
const same = (a, b) => path.resolve(a || '').toLowerCase() === path.resolve(b || '').toLowerCase();
const T0 = (s) => s.target_timerange.start / US, T1 = (s) => T0(s) + s.target_timerange.duration / US;

/** 把在剪映里改过的草稿同步回工程（直接改 p），返回改了什么的清单 */
export function mergeDraft(p, sil, J, map, exp0) {
  const exp = { ...exp0, kept: new Set(exp0.kept), src: (t) => outToSrc(exp0.segs, t) };
  const log = [], warn = [], byId = new Map();
  for (const t of J.tracks) for (const s of t.segments) byId.set(s.id, { s, t });
  const vids = new Map(J.materials.videos.map((v) => [v.id, v]));
  const alive = (id) => byId.get(id)?.s;

  // 1. 正片片段 → 原片时间段
  const parts = [];
  for (const t of J.tracks) if (t.type === 'video') for (const s of t.segments) {
    const v = vids.get(s.material_id);
    if (v && v.type === 'video' && same(v.path, p.base)) parts.push({ a: s.source_timerange.start / US, b: (s.source_timerange.start + s.source_timerange.duration) / US, o: T0(s), sp: s.speed || 1, vis: s.visible !== false, s });
  }
  if (!parts.length) throw new Error('草稿里找不到这个工程的原片，可能选错了草稿');
  parts.sort((x, y) => x.o - y.o);
  if (parts.some((x) => Math.abs(x.sp - 1) > 1e-3)) warn.push('有片段调了速度，软件不支持变速，按原速处理');
  if (parts.some((x, n) => n && x.a < parts[n - 1].a - 0.05)) warn.push('有片段调换了顺序，软件只按原片先后排，顺序没有带回');
  const q = (t) => Math.round(t * p.fps) / p.fps;
  let keep = [];
  for (const x of parts.slice().sort((x, y) => x.a - y.a)) { const a = q(x.a), b = q(x.b), l = keep[keep.length - 1]; if (l && a <= l[1] + 0.5 / p.fps) l[1] = Math.max(l[1], b); else keep.push([a, b]); }
  const cover = (a, b) => keep.reduce((n, [x, y]) => n + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0) / Math.max(0.01, b - a);
  const inDraft = (t) => { for (const x of parts) if (t >= x.o - 1e-3 && t < x.o + (x.b - x.a) + 1e-3) return x.a + t - x.o; return null; };

  /** 原片某一刻现在应该在草稿的什么位置（那一刻被剪掉了就是下一段开头）：拿它和实际位置比，才知道是不是人为挪动的 */
  const toDraft = (t) => { for (const x of parts) { if (t < x.a) return x.o; if (t <= x.b) return x.o + t - x.a; } const l = parts[parts.length - 1]; return l.o + l.b - l.a; };

  /** 是不是人为挪动的：剪映删主轨片段时文字会自动跟着移，图片底不会，所以“跟着移了”和“原地没动”都不算 */
  const moved = (now, was, src) => Math.abs(now - was) > 0.05 && Math.abs(now - toDraft(src)) > 0.12;

  // 2. 句子：声音还在不在、字幕改了什么
  let nd = 0, nr = 0, nt = 0, nh = 0, nm = 0;
  const capSeg = new Map(); for (const [id, m] of Object.entries(map)) if (m.k === 'cap') capSeg.set(m.i, { id, m });
  for (const x of p.sentences) {
    const c = cover(x.s, x.e);
    if (!x.del && c < 0.15 && exp.kept.has(x.i)) { x.del = true; x.why = '在剪映里删掉'; nd++; }
    else if (x.del && c > 0.6) { x.del = false; delete x.why; nr++; }
  }
  const e0 = edl({ ...p, ops: [] }, sil, false);
  const base = e0.segs.map((s) => [s.src, s.end]);
  // 3. 剪辑点差异写成微调
  const ops = [], minus = (A, B) => { let r = A.map((x) => x.slice()); for (const [a, b] of B) { const n = []; for (const [x, y] of r) { if (b <= x || a >= y) { n.push([x, y]); continue; } if (a > x) n.push([x, a]); if (y > b) n.push([b, y]); } r = n; } return r.filter(([a, b]) => b - a > 0.6 / p.fps); };
  for (const [a, b] of minus(base, keep)) ops.push({ a: r3(a), b: r3(b), keep: false });
  for (const [a, b] of minus(keep, base)) ops.push({ a: r3(a), b: r3(b), keep: true });
  const before = JSON.stringify(exp.segs), opsWere = JSON.stringify(p.ops || []);
  p.ops = ops;
  // 字幕
  for (const [i, { id, m }] of capSeg) {
    const x = p.sentences.find((y) => y.i === i), s = alive(id);
    if (!x || x.del) continue;
    if (!s) { if (cover(x.s, x.e) > 0.3 && !x.hide) { x.hide = true; nh++; } continue; }
    const t = textIn(J, s).replace(/\n/g, '');
    if (t !== m.text) { x.text = t; nt++; }
    const near = parts.find((v) => v.b > x.s && v.a < x.e);
    if (near) { // 只有相对声音的位置变了才算“挪动”，跟着前面删减一起移的不算
      const a = inDraft(T0(s) + 0.04);
      if (a !== null && moved(T0(s) + 0.04, exp.INTRO + m.a + 0.04, exp.src(m.a + 0.04))) { x.cs = r3(a); nm++; }
      const len = T1(s) - T0(s), was = m.e - m.a;
      if (Math.abs(len - was) > 0.12) { const b = inDraft(T1(s) - 0.01); if (b !== null) { x.ce = r3(b); nm++; } }
    }
  }
  // 剪映里新加的字幕
  const known = new Set(Object.keys(map)); let extra = 0, na = 0;
  const capTrack = new Set([...capSeg.values()].map(({ id }) => byId.get(id)?.t.id).filter(Boolean));
  for (const t of J.tracks) if (t.type === 'text') for (const s of t.segments) if (!known.has(s.id)) {
    const a = inDraft(T0(s) + 0.02), txt = textIn(J, s);
    if (capTrack.has(t.id) && a !== null && txt) { const b = inDraft(T1(s) - 0.02) ?? a + T1(s) - T0(s); const i = Math.max(...p.sentences.map((y) => y.i)) + 1; p.sentences.push({ i, s: r3(a), e: r3(b), raw: txt, text: txt }); na++; } else extra++;
  }
  p.sentences.sort((a, b) => a.s - b.s || a.i - b.i);
  setOrder(p.sentences);
  const e1 = edl(p, sil);
  if (nd) log.push(`删掉 ${nd} 句`); if (nr) log.push(`恢复 ${nr} 句`); if (nt) log.push(`改字幕 ${nt} 句`); if (nh) log.push(`隐藏字幕 ${nh} 句`); if (nm) log.push(`挪动字幕 ${nm} 处`); if (na) log.push(`新增字幕 ${na} 句`);
  if (JSON.stringify(e1.segs) !== before && JSON.stringify(ops) !== opsWere) log.push(`剪辑点微调 ${ops.length} 处，正片 ${exp.duration.toFixed(1)} 秒 → ${e1.duration.toFixed(1)} 秒`);

  // 4. 章节、字卡、金句、气泡：文字、时间、有没有被删
  const LIST = { chap: 'chapters', card: 'cards', pop: 'pops', bub: 'bubbles' }, NAME = { chap: '章节', card: '字卡', pop: '金句', bub: '气泡' };
  for (const k of Object.keys(LIST)) {
    const list = p.plan[LIST[k]] || [], gone = new Set(); let ct = 0, cm = 0;
    list.forEach((o, n) => {
      const ids = Object.entries(map).filter(([, m]) => m.n === n && (m.k === k || m.k === k + 'T'));
      if (!ids.length) return;
      const live = ids.filter(([id]) => alive(id));
      if (!live.length) { gone.add(o); return; }
      const done = new Set();
      for (const [id, m] of live) if (m.k === k) { const t = textIn(J, alive(id)).replace(/\n/g, ''); if (t !== m.text.replace(/\n/g, '') && !done.has(m.f)) { o[m.f] = t; done.add(m.f); ct++; } }
      const own = live.filter(([, m]) => m.k === k && m.t - exp.INTRO > 0.01), pc = (own.length ? own : live).find(([id, m]) => m.t - exp.INTRO > 0.01 && moved(T0(alive(id)), m.t, exp.src(m.t - exp.INTRO)));
      if (pc) {
        const src = inDraft(T0(alive(pc[0]))), q0 = src === null ? null : anchor(e1.caps, Math.max(0, srcToOut(e1.segs, src) - (pc[1].t - exp.INTRO - pc[1].st)));
        if (q0) { o.at = q0.at; o.dt = q0.dt; cm++; }
      }
    });
    p.plan[LIST[k]] = list.filter((o) => !gone.has(o));
    if (ct) log.push(`改${NAME[k]}文字 ${ct} 处`); if (cm) log.push(`挪动${NAME[k]} ${cm} 个`); if (gone.size) log.push(`删掉${NAME[k]} ${gone.size} 个`);
  }
  // 5. 片头片尾文字
  let cc = 0;
  for (const [id, m] of Object.entries(map)) if (m.k === 'cfg') {
    const s = alive(id), t = s ? textIn(J, s) : '';
    if (t === m.text) continue;
    const ks = m.f.split('.'); let o = p.cfg; for (const x of ks.slice(0, -1)) o = o?.[x];
    if (o) { o[ks[ks.length - 1]] = m.f === 'title' ? t.replace(/\n/g, '') : m.f === 'tags' ? t.split(/\s*·\s*/).filter(Boolean) : t; cc++; }
  }
  if (cc) log.push(`改片头片尾文字 ${cc} 处`);
  // 6. 放大镜头：取每个镜头中点的缩放，反推焦点
  let zc = 0, zp = 0; const goneZ = new Set();
  (p.plan.zooms || []).forEach((z, n) => {
    const Z = exp.zooms.find((v) => v.n === n); if (!Z) return; const B = Z.box || { X: exp.panel.x, Y: exp.panel.y, W: exp.panel.w, H: exp.panel.h, k: 1 }; // 画框当时在哪、多大（全屏放大时是整个屏幕）
    const mid = exp.src(Z.mid ?? (Z.t0 + 0.7 + Z.t1) / 2), part = parts.find((x) => mid >= x.a && mid <= x.b); if (!part) return;
    const c = exp.crops.find((v) => mid >= v.s && mid < v.e); if (!c) return;
    const s = part.s, rel = mid - part.a, kv = (type, d) => { const l = s.common_keyframes.find((k) => k.property_type === type)?.keyframe_list; if (!l?.length) return d; const L = l.map((k) => [k.time_offset / US, k.values[0]]).sort((a, b) => a[0] - b[0]); if (rel <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (rel <= L[i][0]) { const u = (rel - L[i - 1][0]) / (L[i][0] - L[i - 1][0] || 1); return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * u; } return L[L.length - 1][1]; };
    const sc = kv('KFTypeScaleX', s.clip.scale.x), px = kv('KFTypePositionX', s.clip.transform.x), py = kv('KFTypePositionY', s.clip.transform.y);
    const fitK = Math.min(1920 / c.crop[2], 1080 / c.crop[3]), w = sc * c.crop[2] * fitK, h = sc * c.crop[3] * fitK, zs = w / c.box.w, L = 960 + px * 960 - w / 2 - B.X, Tp = 540 - py * 540 - h / 2 - B.Y;
    const cx = L - c.box.x * zs, cy = Tp - c.box.y * zs;
    if (Math.abs(zs - Z.s) < 0.03 && Math.abs(cx - Z.x) < 12 && Math.abs(cy - Z.y) < 12) return;
    if (z.path) { zp++; return; } // 镜头中途还要走别的点，只凭一处推不回去
    if (zs / B.k < 1.05 && !z.full) { goneZ.add(z); return; }
    const S = exp.panel.w / p.layout.out.w; z.s = Math.round((zs / B.k) * 100) / 100; z.x = Math.round((B.W / 2 - cx) / (S * zs)); z.y = Math.round((B.H / 2 - cy) / (S * zs)); zc++;
  });
  if (goneZ.size) p.plan.zooms = p.plan.zooms.filter((z) => !goneZ.has(z));
  if (zc) log.push(`改放大镜头 ${zc} 个`); if (goneZ.size) log.push(`取消放大镜头 ${goneZ.size} 个`);

  if (zp) warn.push(`${zp} 处要走几个点的放大在剪映里改过，带不回来，请在软件里改`);
  const fx = J.tracks.filter((t) => ['effect', 'filter', 'sticker', 'adjust'].includes(t.type)).reduce((n, t) => n + t.segments.length, 0) + (J.materials.transitions?.length || 0);
  if (fx) warn.push(`${fx} 个剪映特效、滤镜、贴纸或转场带不回来，要保留它们请直接在剪映里导出`);
  if (extra) warn.push(`${extra} 条另外加的文字没有对应位置，没带回`);
  if (!log.length) log.push('没有发现改动');
  return { log, warn };
}

/** 导出时记下来、读回时要用的数据 */
export function snapshotForMerge(p, eng, T) {
  const segs = eng.segments.segments, P = T.panel;
  return { segs, duration: eng.segments.duration, INTRO: T.INTRO, panel: P, kept: eng.captions.map((c) => c.sid),
    crops: cropsOf(p).map((c) => ({ ...c, box: fitBox(c.crop, p.layout.out, P) })),
    zooms: T.zooms.map(({ t0, t1, n }) => { const z = p.plan.zooms[n], mid = r3((t0 + Math.min(t1 - t0, z.in ?? 0.7) + t1) / 2), c = camAt(T.cam, mid); return { t0, t1, n, mid, x: c.x, y: c.y, s: c.s, box: { X: c.X, Y: c.Y, W: c.W, H: c.H, k: c.s / z.s } }; }) };
}

/** 任意剪映草稿 → 新工程需要的素材清单 */
export function draftToSource(J) {
  const vids = new Map(J.materials.videos.map((v) => [v.id, v]));
  const vt = J.tracks.filter((t) => t.type === 'video' && t.segments.length);
  if (!vt.length) throw new Error('草稿里没有视频');
  const clips = vt[0].segments.slice().sort((a, b) => a.target_timerange.start - b.target_timerange.start).map((s) => { const v = vids.get(s.material_id) || {}; return { file: v.path, photo: v.type === 'photo', a: (s.source_timerange?.start || 0) / US, len: (s.source_timerange?.duration || s.target_timerange.duration) / US, o: T0(s), d: s.target_timerange.duration / US, speed: s.speed || 1, crop: v.crop, vol: s.volume ?? 1 }; });
  const lost = [...new Set(clips.filter((c) => !c.file || !fs.existsSync(c.file)).map((c) => c.file || '（没有路径）'))];
  if (lost.length) throw new Error('草稿引用的素材找不到了：\n' + lost.slice(0, 5).join('\n'));
  const files = [...new Set(clips.map((c) => c.file.toLowerCase()))];
  const simple = files.length === 1 && clips.every((c, n) => !c.photo && Math.abs(c.speed - 1) < 1e-3 && (!n || c.a >= clips[n - 1].a + clips[n - 1].len - 0.05));
  // 字幕：取条数最多的那条文字轨
  const tt = J.tracks.filter((t) => t.type === 'text').sort((a, b) => b.segments.length - a.segments.length)[0];
  const caps = (tt?.segments || []).map((s) => ({ s: T0(s), e: T1(s), raw: textIn(J, s).replace(/\n/g, '') })).filter((c) => c.raw).sort((a, b) => a.s - b.s);
  const others = J.tracks.filter((t) => t !== vt[0] && t !== tt).reduce((n, t) => n + t.segments.length, 0);
  return { clips, simple, caps, others, canvas: J.canvas_config };
}
