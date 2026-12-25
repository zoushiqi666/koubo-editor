// 检查和安装运行环境：装在用户数据文件夹里（见 where.mjs），不要管理员权限，不改系统设置
// 官方来源优先，连不上或太慢换国内镜像；每个文件都核对校验值；下载能接着上次继续
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
import { RUNTIME as RT, ENV_FILE, adopt } from './where.mjs';
const TOOLS = import.meta.dirname, ENGINE = path.resolve(TOOLS, '..'), ROOT = path.resolve(ENGINE, '../../..'), DL = path.join(RT, 'dl');
const SRC = JSON.parse(fs.readFileSync(path.join(TOOLS, 'runtime.json'), 'utf8')), TAR = path.join(process.env.SystemRoot || 'C:/Windows', 'System32/tar.exe');

/** 跑一遍检测，返回还缺什么 [{key,name,use,mb}]；spare：查可选的备用渲染组件 */
export async function check(api, spare) {
  try { fs.mkdirSync(RT, { recursive: true }); const t = path.join(RT, 'test'); fs.writeFileSync(t, ''); fs.unlinkSync(t); } catch { throw new Error('组件文件夹不能写入，可能被安全软件拦了：' + RT); }
  await adopt(ROOT, api.step);
  api.step('检查电脑上有什么，要十几秒');
  await api.run(process.execPath, [path.join(TOOLS, 'setup.mjs')], { keep: true, ok: [0, 1] });
  return JSON.parse(fs.readFileSync(ENV_FILE, 'utf8'))[spare ? 'spare' : 'need'].map((key) => ({ key, name: SRC[key].name, use: SRC[key].use, mb: SRC[key].mb }));
}
const good = (f, it) => fs.existsSync(f) && fs.statSync(f).size === it.size && new Promise((r) => { const h = createHash('sha256'); fs.createReadStream(f).on('data', (b) => h.update(b)).on('end', () => r(h.digest('hex') === it.sha256)); });

async function get(api, it, title) {
  const dst = path.join(DL, it.file), part = dst + '.part'; if (await good(dst, it)) return; fs.mkdirSync(DL, { recursive: true }); let why = '';
  for (let n = 0; n < it.urls.length * 2; n++) {
    const u = it.urls[n % it.urls.length], site = new URL(u).host, stop = new AbortController(); let timer;
    try {
      let have = fs.existsSync(part) ? fs.statSync(part).size : 0;
      if (have < it.size) {
        const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(new Error('没有反应')), 20000); }; alive();
        const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0', ...(have ? { range: `bytes=${have}-` } : {}) }, signal: stop.signal }); if (!r.ok) throw new Error('返回 ' + r.status); if (r.status !== 206) have = 0;
        const fd = fs.openSync(part, have ? 'a' : 'w'), t0 = Date.now(); let gotN = 0;
        try { for await (const b of r.body) { alive(); fs.writeSync(fd, b); gotN += b.length; const s = (Date.now() - t0) / 1000, v = gotN / Math.max(0.1, s) / 1048576; api.tick(`${title}　${((have + gotN) / 1048576).toFixed(0)}/${(it.size / 1048576).toFixed(0)} MB　${v.toFixed(1)} MB/秒　来自 ${site}`, ((have + gotN) / it.size) * 100); if (s > 15 && v < 0.1 && n < it.urls.length - 1) throw new Error('太慢了'); } } finally { fs.closeSync(fd); }
      }
      if (fs.statSync(part).size < it.size) throw new Error('下载中断');
      if (!(await good(part, it))) { fs.rmSync(part, { force: true }); throw new Error('文件校验不通过，已丢弃'); }
      fs.renameSync(part, dst); return;
    } catch (e) { if (/已取消/.test(e.message)) throw e; why = `${site}：${stop.signal.aborted ? '没有反应' : e.cause?.code || e.message}`; api.log(`${why}，换个来源再试`); } finally { clearTimeout(timer); }
  }
  throw new Error(`${it.file} 下载失败（${why}）。检查网络后再点一次安装，会接着上次继续`);
}
const untar = async (api, file, to) => {
  fs.mkdirSync(to, { recursive: true });
  try { return await api.run(TAR, ['-xf', path.relative(to, path.join(DL, file))], { cwd: to }); } catch (e) { // 老一点或精简过的 Windows 没有 tar，用 PowerShell 解压
    if (/已取消/.test(e.message) || !file.endsWith('.zip')) throw e; api.log('系统自带的 tar 没解开，换 PowerShell');
    return api.run(path.join(process.env.SystemRoot || 'C:/Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', '$ProgressPreference="SilentlyContinue"; Add-Type -A System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($env:KB_ZIP, $env:KB_TO)'], { env: { KB_ZIP: path.join(DL, file), KB_TO: to } });
  }
}; // 用相对路径，软件放在中文文件夹里也能解压

/** 先装到临时文件夹，全部成功再改成正式名字，中途断掉不会留下半套 */
async function one(api, key, label) {
  const x = SRC[key], to = path.join(RT, key), tmp = path.join(RT, '_' + key); for (const d of [tmp, to]) fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  for (const f of x.files) await get(api, f, `${label} ${x.name}`);
  api.step(`${label} 安装 ${x.name}`, 99);
  if (x.npm) {
    for (const f of ['package.json', 'package-lock.json']) fs.copyFileSync(path.join(ENGINE, 'hyperframes', f), path.join(tmp, f));
    await untar(api, x.files[0].file, path.join(DL, 'npm')); const cli = path.join(DL, 'npm/package/bin/npm-cli.js'); let done = false;
    for (const reg of x.npm) { // npm 会按 package-lock.json 里的官方校验值核对每个包，换镜像也一样
      try { if (!(await fetch(`${reg}/hyperframes/0.10.18`, { signal: AbortSignal.timeout(8000) })).ok) continue; } catch { api.log(new URL(reg).host + ' 连不上，换个来源'); continue; }
      api.step(`${label} 安装 ${x.name}（来自 ${new URL(reg).host}，一般一两分钟）`, 50);
      try { await api.run(process.execPath, [cli, 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--no-update-notifier', '--loglevel=error', '--registry=' + reg, '--cache=' + path.join(DL, 'cache'), '--fetch-retries=1', '--fetch-timeout=30000'], { cwd: tmp }); done = true; break; } catch (e) { if (/已取消/.test(e.message)) throw e; api.log('没成功，换个来源'); }
    }
    if (!done) throw new Error('HyperFrames 下载失败，检查网络后再点一次安装');
  } else for (const f of x.files) if (f.raw) fs.renameSync(path.join(DL, f.file), path.join(tmp, f.file)); else await untar(api, f.file, f.to ? path.join(tmp, f.to) : tmp);
  if (key === 'ffmpeg') { const a = path.join(tmp, fs.readdirSync(tmp)[0]); for (const f of ['ffmpeg.exe', 'ffprobe.exe']) fs.renameSync(path.join(a, 'bin', f), path.join(tmp, f)); for (const f of ['LICENSE', 'README.txt']) fs.copyFileSync(path.join(a, f), path.join(tmp, f)); fs.rmSync(a, { recursive: true, force: true }); }
  if (key === 'python') fs.writeFileSync(path.join(tmp, 'python312._pth'), 'python312.zip\r\n.\r\nLib\\site-packages\r\nimport site\r\n'); // 便携版默认不认第三方包
  fs.renameSync(tmp, to);
}
const room = () => { const free = (fs.mkdirSync(RT, { recursive: true }), fs.statfsSync(RT)); if ((free.bavail * free.bsize) / 1073741824 < 1.5) throw new Error('C 盘空间不够，至少要留 1.5 GB（组件装在 ' + RT + '）'); };
/** 识别文字的可选组件：ocr 读画面字幕、asr 听声音。都用软件自带的 Python 跑，没有就一起装 */
export const lack = (keys) => ['python', ...keys].filter((k) => !fs.existsSync(path.join(RT, k)));
export const sizeOf = (keys) => lack(keys).reduce((n, k) => n + SRC[k].mb, 0);
export async function add(api, keys) { await adopt(ROOT, api.step); const L = lack(keys); if (!L.length) return; room(); for (const [n, k] of L.entries()) await one(api, k, `${n + 1}/${L.length}`); fs.rmSync(DL, { recursive: true, force: true }); }
export async function install(api, spare) {
  room();
  const need = await check(api, spare); for (const [n, x] of need.entries()) await one(api, x.key, `${n + 1}/${need.length}`);
  const left = await check(api, spare); if (left.length) throw new Error(`还有没装好的：${left.map((x) => x.name).join('、')}。可能被安全软件拦了，关掉后再试一次`);
  fs.rmSync(DL, { recursive: true, force: true });
}
