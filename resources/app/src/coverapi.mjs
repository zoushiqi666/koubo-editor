// 封面的服务端接口：截帧、存照片、抠人、导出 PNG。图片都放在 工程文件夹/封面/，p.cover 里只写文件名
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { cropsOf } from './core.mjs';
import { SIZE, coverView, coverHtml, fontsOf } from './cover.mjs';

const EXT = /^image\/(png|jpeg)$/, okName = (f) => { if (!f || /[\\/:]|^\.\.?$/.test(f)) throw new Error('图片名字不对'); return f; };
/** 把 root/index.html 画成 PNG。竖版比屏幕高，看不见的窗口开不了那么高，所以上下两半各画一次再拼 */
export async function drawCover(api, drawShots, ff, root, r, out, cpu) {
  const [w, h] = SIZE[r]; if (r === 'h') return drawShots(api, root, 'cover', [{ proj: root, t: 0, out }], { w, h, cpu });
  const half = [path.join(root, '上.png'), path.join(root, '下.png')];
  await drawShots(api, root, 'cover', [{ proj: root, t: 0, out: half[0] }, { proj: root, t: 1, js: `document.getElementById('cv').style.cssText='position:absolute;left:0;top:-${h / 2}px'`, out: half[1] }], { w, h: h / 2, cpu });
  await api.run(ff, ['-v', 'error', '-y', '-i', half[0], '-i', half[1], '-filter_complex', 'vstack', '-frames:v', '1', '-update', '1', out]);
}
export function coverApi({ dirOf, load, who, FF, mini, drawShots, gpu, IN, RUNTIME, ENGINE, job }) {
  const dir = (id) => path.join(dirOf(id), '封面'), at = (id, f) => path.join(dir(id), okName(f));
  const raw = (args) => new Promise((ok) => execFile(FF(), ['-v', 'error', ...args], { encoding: 'buffer', maxBuffer: 1 << 26, windowsHide: true }, (e, out) => ok(e ? null : out)));
  /** 从留下的句子里挑 16 个时刻，选画面内容铺得开、又不太密的一帧 */
  async function best(id, p) {
    const S = p.sentences.filter((x) => !x.del), T = Array.from({ length: Math.min(16, S.length) }, (_, k, n = Math.min(16, S.length)) => S[Math.floor(((k + 0.5) / n) * S.length)]).map((x) => (x.s + x.e) / 2); if (!T.length) return p.dur * 0.2;
    const v = path.join(dirOf(id), 'work', 'proxy.mp4'), W = 160, H = 90, f = fs.existsSync(v) ? v : p.base; let top = [-9, T[0]];
    await Promise.all([0, 1, 2, 3].map(async (part) => { for (let k = part; k < T.length; k += 4) {
      const b = await raw(['-ss', T[k].toFixed(3), '-i', f, '-frames:v', '1', '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-']); if (b?.length !== W * H) continue;
      let n = 0; const cell = new Set(); for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; if (Math.abs(b[i] - b[i + 1]) + Math.abs(b[i] - b[i + W]) > 28) { n++; cell.add(((y / 11) | 0) * 100 + ((x / 16) | 0)); } }
      const s = cell.size / 90 - 3 * Math.max(0, n / (W * H) - 0.2); if (s > top[0]) top = [s, T[k]];
    } }));
    return top[1];
  }
  return {
    /** 截一帧当底图。t 是原片第几秒，不写就自动挑 */
    coverframe: async (b) => {
      const p = b.p || load(b.id), t = Math.min(p.dur - 0.1, Math.max(0, b.t ?? (await best(b.id, p)))), c = (cropsOf(p).find((s) => t >= s.s && t < s.e) || cropsOf(p)[0]).crop, file = `帧-${Math.round(t * 1000)}-${c.join('x')}-${Math.round(fs.statSync(p.base).mtimeMs).toString(36)}.jpg`, out = at(b.id, file);
      fs.mkdirSync(dir(b.id), { recursive: true });
      if (!fs.existsSync(out)) await mini().run(FF(), ['-v', 'error', '-y', '-ss', t.toFixed(3), '-i', p.base, '-frames:v', '1', '-vf', `crop=${c[2]}:${c[3]}:${c[0]}:${c[1]},scale='min(1920,iw)':-2`, '-q:v', '2', '-update', '1', out]);
      return { file, t: Math.round(t * 1000) / 1000 };
    },
    /** 存用户选的图（界面已经转成 jpg 或 png）：{ id, data: dataURL } */
    coverphoto: (b) => {
      const m = /^data:([^;]+);base64,(.+)$/s.exec(b.data || ''); if (!m || !EXT.test(m[1])) throw new Error('这张图片打不开'); fs.mkdirSync(dir(b.id), { recursive: true });
      const file = `图-${Date.now().toString(36)}.${m[1] === 'image/png' ? 'png' : 'jpg'}`; fs.writeFileSync(at(b.id, file), Buffer.from(m[2], 'base64')); return { file };
    },
    /** 抠图组件装了没有，没装要下载多少 */
    covercomp: () => ({ ok: !IN.lack(['matte']).length, mb: IN.sizeOf(['matte']) }),
    /** 把照片里的人抠出来，没装组件就先装；结果 { f, w, h } */
    covercut: (b) => { const src = at(b.id, b.file); return { job: job(b.id + ' 抠图', '抠出照片里的人', async (api) => {
      await IN.add(api, ['matte']); api.step('抠图', 30); api.log('一般十几秒，电脑忙的时候会久一点'); const f = b.file.replace(/\.\w+$/, '-抠好.png');
      const o = await api.run(path.join(RUNTIME, 'python/python.exe'), [path.join(ENGINE, 'py/matte.py'), path.join(RUNTIME, 'matte'), src, at(b.id, f)], { keep: true }); return { f, ...JSON.parse(o.trim().split('\n').pop()) };
    }) }; },
    /** 导出 PNG 到工程文件夹。b.p 不写就读存好的；ratios 默认横竖都要；total 是合集一共几集 */
    coverexport: (b) => ({ job: job(b.id + ' 封面', '导出封面', async (api) => {
      const p = b.p || load(b.id); let frame; if (!p.cover) frame = await coverApi({ dirOf, load, FF, mini }).coverframe({ id: b.id, p }); const W = who(b.id, p.cfg.who), V = coverView(p, { total: b.total, frame, who: W }), files = [], root = fs.mkdtempSync(path.join(os.tmpdir(), 'kbcover-')), name = String(p.name).replace(/[\\/:*?"<>|\r\n]/g, ' ').trim().slice(0, 60) || '未命名';
      try {
        fs.mkdirSync(path.join(root, '图')); for (const f of [V.shot, V.cut?.f]) if (f && fs.existsSync(at(b.id, f))) fs.copyFileSync(at(b.id, f), path.join(root, '图', f)); for (const q of Object.values(W?.poses || {})) fs.copyFileSync(path.join(W.dir, q.f), path.join(root, '图', q.f)); for (const f of fontsOf(V.skin)) fs.copyFileSync(path.join(ENGINE, 'fonts', f), path.join(root, f));
        for (const [n, r] of (b.ratios || ['h', 'v']).entries()) {
          api.step(`画${r === 'h' ? '横' : '竖'}版`, 20 + n * 40); const out = path.join(dirOf(b.id), `${name}-封面-${r === 'h' ? '横' : '竖'}.png`);
          fs.writeFileSync(path.join(root, 'index.html'), coverHtml(V, r, { asset: (f) => '图/' + encodeURIComponent(f), fontUrl: (f) => f })); await drawCover(api, drawShots, FF(), root, r, out, !gpu()); files.push(out);
        }
      } finally { fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
      return { files };
    }) }),
  };
}
