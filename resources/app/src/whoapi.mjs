// 自己的小人：存在 <软件数据>/小人/<id>/（who.json + 图片），哪个工程用到就复制一份进工程，库里删了老工程也照样能用
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { SLOTS } from '../engine/gen/ip/pic.mjs';

export function whoApi({ DATA, dirOf, rj, wj, load, projects, settings, setting, job, IN, RUNTIME, ENGINE }) {
  const LIB = path.join(DATA, '小人'), ok = (id) => /^my-[a-z0-9]+$/.test(id || ''), lib = (id) => path.join(LIB, id), mine = (pid, id) => path.join(dirOf(pid.split(':')[0]), '小人', id), meta = (d) => rj(path.join(d, 'who.json'), null), TMP = path.join(LIB, '临时');
  const uid = () => randomBytes(5).toString('hex');
  /** 工程里的那份跟上库里的 */
  const sync = (pid, id) => { const a = lib(id), b = mine(pid, id), m = meta(a); if (m && meta(b)?.rev !== m.rev) { fs.rmSync(b, { recursive: true, force: true }); fs.cpSync(a, b, { recursive: true }); } };
  /** 这个工程用的小人：{ …who.json, dir }；没选、或哪里都找不到，返回 null（画默认的）。合集里后做的集，库里删了就从别的集拿 */
  function find(pid, id) { if (!ok(id)) return null; sync(pid, id); const d = mine(pid, id); if (!meta(d)) { const o = projects().map((x) => mine(x, id)).find(meta); if (o) fs.cpSync(o, d, { recursive: true }); } const m = meta(d); return m && { ...m, dir: d }; }
  const all = () => (fs.existsSync(LIB) ? fs.readdirSync(LIB).filter(ok).map((id) => meta(lib(id))).filter(Boolean).sort((a, b) => a.time - b.time) : []);
  const bytes = (data) => { const m = /^data:image\/(webp|png|jpeg);base64,(.+)$/s.exec(data || ''); if (!m) throw new Error('这张图片打不开'); return [m[1], Buffer.from(m[2], 'base64')]; };
  return { find, def: () => (ok(settings.who) && meta(lib(settings.who)) ? settings.who : null), file: (id, f) => (id === '临时' || ok(id) ? path.join(LIB, id, f) : ''), api: {
    /** 能选的小人。b.id 是工程：它用的那个就算库里删了也列出来 */
    whos: (b) => { const L = all().map((m) => ({ ...m, url: `/who/${m.id}/` })), p = b.id && b.who && !L.some((m) => m.id === b.who) && find(b.id, b.who); if (p) L.push({ ...p, dir: undefined, gone: true, url: `/p/${encodeURIComponent(b.id)}/${encodeURIComponent('小人')}/${p.id}/` }); return { list: L, def: settings.who || '' }; },
    /** 新建或改一个：{ id?, name, shape, box, poses: { main: { data, w, h } 新图 | { f, w, h } 原来的 }, def } */
    whosave: (b) => {
      if (b.id && !ok(b.id)) throw new Error('小人编号不对'); if (!b.poses?.main) throw new Error('先放一张主图');
      const id = b.id || 'my-' + uid(), d = lib(id), rev = uid(), poses = {}; fs.mkdirSync(d, { recursive: true });
      for (const k of Object.keys(SLOTS)) { const q = b.poses[k]; if (!q) continue; let f = q.f; if (q.data) { const [t, buf] = bytes(q.data); f = `${k}-${rev}.${t}`; fs.writeFileSync(path.join(d, f), buf); } else if (!f || path.basename(f) !== f || !fs.existsSync(path.join(d, f))) throw new Error('图片不见了，重新放一次'); poses[k] = { f, w: +q.w, h: +q.h, ...(q.dx === undefined ? {} : { dx: +q.dx, dy: +q.dy }) }; }
      const m = { id, name: String(b.name || '').trim().slice(0, 20) || '我的小人', shape: b.shape === 'round' ? 'round' : 'cut', box: b.box, poses, rev, time: meta(d)?.time || Date.now() }; wj(path.join(d, 'who.json'), m);
      const keep = new Set(['who.json', ...Object.values(poses).map((q) => q.f)]); for (const f of fs.readdirSync(d)) if (!keep.has(f)) fs.rmSync(path.join(d, f), { force: true });
      fs.rmSync(TMP, { recursive: true, force: true }); if (b.def) setting({ who: id }); else if (settings.who === id) setting({ who: '' }); return { ...m, url: `/who/${id}/` };
    },
    /** 从库里删掉。正在用它的工程先各留一份 */
    whodel: (b) => { if (!ok(b.id)) throw new Error('小人编号不对'); for (const d of projects()) if (load(d).cfg?.who === b.id) sync(d, b.id); fs.rmSync(lib(b.id), { recursive: true, force: true }); if (settings.who === b.id) setting({ who: '' }); return {}; },
    /** 用抠图组件去背景；结果 { url, x, y, w, h }，x、y 是抠出来的那块在原图的位置 */
    whocut: (b) => { const [t, buf] = bytes(b.data), n = uid(); return { job: job('__who', '抠掉背景', async (api) => {
      await IN.add(api, ['matte']); api.step('抠图', 30); api.log('一般十几秒，电脑忙的时候会久一点'); fs.mkdirSync(TMP, { recursive: true }); const src = path.join(TMP, `${n}.${t}`), out = `${n}-抠好.png`; fs.writeFileSync(src, buf);
      const o = await api.run(path.join(RUNTIME, 'python/python.exe'), [path.join(ENGINE, 'py/matte.py'), path.join(RUNTIME, 'matte'), src, path.join(TMP, out)], { keep: true }); return { url: `/who/${encodeURIComponent('临时')}/${encodeURIComponent(out)}`, ...JSON.parse(o.trim().split('\n').pop()) };
    }) }; },
  } };
}
