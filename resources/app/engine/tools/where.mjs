// 组件和检测结果放在哪：Windows 的用户数据文件夹，不在软件里，所以换新版软件不用重下
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
export const HOME_DIR = process.env.KB_HOME || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData/Local'), '口播剪辑台');
export const RUNTIME = path.join(HOME_DIR, 'runtime'), ENV_FILE = path.join(HOME_DIR, 'local-env.json');
const KEYS = ['ffmpeg', 'python', 'browser', 'hyperframes', 'ocr', 'asr', 'matte', '.venv'];
const sizeOf = (d) => fs.readdirSync(d, { withFileTypes: true, recursive: true }).reduce((s, f) => s + (f.isFile() ? fs.statSync(path.join(f.parentPath, f.name)).size : 0), 0);
/** 分享包自带 ffmpeg 和 python，2.0 也把组件装在软件文件夹里：同一个文件夹里的搬过来，旁边旧版文件夹里的拷一份过来。搬不动（空间不够、正在用）就算了，后面会提示重新下载 */
export async function adopt(root, step) {
  const src = (d, k) => (k === '.venv' ? path.join(d, 'resources/app/engine/.venv') : path.join(d, 'runtime', k));
  let near = []; try { near = fs.readdirSync(path.dirname(root)).map((d) => path.join(path.dirname(root), d)).filter((d) => d !== root && fs.existsSync(path.join(d, 'resources/app/engine')) && KEYS.some((k) => fs.existsSync(src(d, k)))); } catch {}
  let n = 0; for (const d of [root, ...near]) for (const k of KEYS) {
    const from = src(d, k), to = path.join(RUNTIME, k), tmp = path.join(RUNTIME, '_' + k); if (!fs.existsSync(from) || fs.existsSync(to)) continue;
    step?.('把组件放到固定的位置，以后换新版不用重下', (n / KEYS.length) * 100); fs.mkdirSync(RUNTIME, { recursive: true });
    if (d === root) try { fs.renameSync(from, to); n++; continue; } catch {}
    try {
      fs.rmSync(tmp, { recursive: true, force: true }); const v = fs.statfsSync(RUNTIME); if (v.bavail * v.bsize < sizeOf(from) + 5e8) continue;
      await fs.promises.cp(from, tmp, { recursive: true }); fs.renameSync(tmp, to); n++;
    } catch { fs.rmSync(tmp, { recursive: true, force: true }); continue; }
    if (d === root) try { fs.rmSync(from, { recursive: true, force: true }); } catch {}
  }
  return n;
}
