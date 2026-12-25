#!/usr/bin/env node
// 口播剪辑台 · 环境检查：找出本机已有的工具，写 local-env.json，列出缺什么
//   node engine/tools/setup.mjs
// 必需项由同目录的 install.mjs 下载到用户数据文件夹（where.mjs），软件界面会先列清单、问过用户再装
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RUNTIME, ENV_FILE } from './where.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const HOME = os.homedir();
const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');

const run = (cmd, a = [], opt = {}) => {
  try {
    const r = spawnSync(cmd, a, { encoding: 'utf8', timeout: 60000, shell: opt.shell || false, windowsHide: true });
    return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') };
  } catch { return { ok: false, out: '' }; }
};
const exists = (p) => { try { return p && fs.existsSync(p); } catch { return false; } };
const globDirs = (base, re) => { try { return fs.readdirSync(base).filter((n) => re.test(n)).map((n) => path.join(base, n)); } catch { return []; } };
const which = (name) => {
  const r = WIN ? run('where', [name]) : run('which', [name]);
  return r.ok ? r.out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
};

const SRC = JSON.parse(fs.readFileSync(path.join(KIT, 'tools', 'runtime.json'), 'utf8'));

// ---------------- 检测 ----------------
function checkNode() {
  const v = process.versions.node.split('.').map(Number);
  const ok = v[0] > 22 || (v[0] === 22 && v[1] >= 19);
  return { ok, version: process.versions.node, need: '>= 22.19（HyperFrames 要求）', path: process.execPath };
}
function npmRoot() {
  try { return execFileSync(WIN ? 'cmd' : 'npm', WIN ? ['/d', '/c', 'npm root -g'] : ['root', '-g'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim().split(/\r?\n/).pop(); }
  catch { return ''; }
}
function checkHyperframes() {
  for (const root of [path.join(RUNTIME, 'hyperframes', 'node_modules'), npmRoot()]) {
    const dir = path.join(root, 'hyperframes'), pkg = path.join(dir, 'package.json');
    if (!root || !exists(pkg)) continue;
    const version = JSON.parse(fs.readFileSync(pkg, 'utf8')).version, v = version.split('.').map(Number);
    if (v[0] !== 0 || v[1] !== 10 || v[2] < 18) continue; // 只认测过的 0.10.x，别的版本渲染参数可能变了
    return { ok: true, version, path: dir };
  }
  return { ok: false };
}
// 渲染用的浏览器。不提前备好的话，HyperFrames 会在第一次渲染时自己去 Google 下载，国内常常连不上
function checkBrowser() {
  const cache = path.join(HOME, '.cache', 'hyperframes', 'chrome', 'chrome-headless-shell');
  for (const d of [path.join(RUNTIME, 'browser'), ...globDirs(cache, /^win64-/).sort().reverse()]) { const p = path.join(d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'); if (exists(p)) return { ok: true, path: p }; }
  return { ok: false };
}

const NEED_FILTERS = ['fps', 'select', 'aselect', 'overlay', 'crop', 'scale', 'pad', 'tile', 'drawgrid', 'afade', 'acrossfade', 'loudnorm', 'silencedetect', 'amix', 'adelay', 'alimiter', 'unpremultiply', 'asetnsamples', 'split'];
function ffmpegInfo(bin) {
  const v = run(bin, ['-hide_banner', '-version']);
  if (!v.ok) return null;
  const f = run(bin, ['-hide_banner', '-filters']).out;
  const have = new Set(f.split(/\r?\n/).map((l) => l.trim().split(/\s+/)[1]).filter(Boolean));
  const missing = NEED_FILTERS.filter((x) => !have.has(x));
  const enc = run(bin, ['-hide_banner', '-encoders']).out, tf = path.join(os.tmpdir(), `kb-${process.pid}.txt`); fs.writeFileSync(tf, 'null'); // 7.0 以前的版本不认“从文件读滤镜”这种写法
  if (!missing.length && !run(bin, ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=64x64:r=30', '-/filter_complex', tf, '-frames:v', '1', '-f', 'null', '-']).ok) missing.push('新版写法（要 7.0 以上）'); fs.rmSync(tf, { force: true });
  return { path: bin, version: (v.out.match(/ffmpeg version (\S+)/) || [])[1], missing, x264: /libx264/.test(enc), nvenc: /h264_nvenc/.test(enc) && run(bin, ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=640x360:r=30', '-frames:v', '5', '-c:v', 'h264_nvenc', '-f', 'null', '-']).ok }; // 真编几帧：驱动太旧时列表里有、实际用不了
}
function ffmpegCandidates() {
  const c = new Set();
  const add = (p) => { if (p && exists(p)) c.add(path.resolve(p)); };
  const exe = WIN ? 'ffmpeg.exe' : 'ffmpeg';
  add(path.join(RUNTIME, 'ffmpeg', exe));
  add(process.env.HYPERFRAMES_FFMPEG_PATH);
  which('ffmpeg').forEach(add);
  if (WIN) {
    ['C:\\ffmpeg\\bin', 'D:\\ffmpeg\\bin', 'C:\\Tools\\ffmpeg', 'D:\\Tools\\ffmpeg', 'C:\\Program Files\\ffmpeg\\bin', path.join(HOME, 'scoop', 'shims')].forEach((d) => add(path.join(d, exe)));
    const wg = path.join(HOME, 'AppData', 'Local', 'Microsoft', 'WinGet', 'Packages');
    for (const d of globDirs(wg, /^Gyan\.FFmpeg/)) for (const s of globDirs(d, /ffmpeg/)) add(path.join(s, 'bin', exe));
    const uv = path.join(HOME, 'AppData', 'Local', 'uv', 'cache', 'archive-v0');
    for (const d of globDirs(uv, /.*/)) for (const sub of [path.join(d, 'imageio_ffmpeg', 'binaries'), path.join(d, 'Lib', 'site-packages', 'imageio_ffmpeg', 'binaries')])
      for (const f of globDirs(sub, /^ffmpeg.*\.exe$/)) add(f);
  } else {
    ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'].forEach(add);
  }
  return [...c];
}
function checkFfmpeg() {
  const list = ffmpegCandidates().map(ffmpegInfo).filter(Boolean);
  const good = list.filter((x) => !x.missing.length && x.x264).sort((a, b) => (b.nvenc - a.nvenc));
  return { ok: good.length > 0, best: good[0] || null, others: list.filter((x) => x !== good[0]).map((x) => ({ path: x.path, missing: x.missing })) };
}
function checkFfprobe(ffmpegPath) {
  const c = [];
  if (process.env.HYPERFRAMES_FFPROBE_PATH) c.push(process.env.HYPERFRAMES_FFPROBE_PATH);
  if (ffmpegPath) c.push(path.join(path.dirname(ffmpegPath), WIN ? 'ffprobe.exe' : 'ffprobe'));
  c.push(path.join(RUNTIME, 'ffmpeg', 'ffprobe.exe'), ...which('ffprobe'));
  for (const p of c) if (exists(p) && run(p, ['-version']).ok) return { ok: true, path: path.resolve(p) };
  return { ok: false };
}
function pyHas(py, mod) { return run(py[0], [...py.slice(1), '-c', `import ${mod}`]).ok; }
function pythonCandidates() {
  const c = [];
  const kitVenv = path.join(RUNTIME, '.venv', WIN ? 'Scripts/python.exe' : 'bin/python');
  if (exists(kitVenv)) c.push([kitVenv]);
  const own = path.join(RUNTIME, 'python', 'python.exe'); if (exists(own)) c.push([own]);
  for (const p of which(WIN ? 'python' : 'python3')) if (!/WindowsApps/i.test(p)) c.push([p]);
  if (WIN && which('py').length) c.push(['py', '-3']);
  if (WIN) { // 常见的已有虚拟环境（例如 Remotion 工具包的 demucs-env）
    for (const d of ['D:\\Remotion\\demucs-env', 'C:\\Remotion\\demucs-env']) { const p = path.join(d, 'Scripts', 'python.exe'); if (exists(p)) c.push([p]); }
  }
  return c;
}
function checkPython() {
  const all = [];
  for (const py of pythonCandidates()) {
    const v = run(py[0], [...py.slice(1), '--version']);
    if (!v.ok) continue;
    all.push({ cmd: py, version: v.out.trim().replace('Python ', ''), numpy: pyHas(py, 'numpy'), musicgen: pyHas(py, 'transformers') && pyHas(py, 'torch') });
  }
  const best = all.find((x) => x.numpy) || all[0] || null;
  return { ok: !!(best && best.numpy), best, all };
}
function checkFont() {
  const dirs = WIN ? ['C:\\Windows\\Fonts', path.join(HOME, 'AppData', 'Local', 'Microsoft', 'Windows', 'Fonts')]
    : [path.join(HOME, 'Library', 'Fonts'), '/Library/Fonts', '/System/Library/Fonts'];
  for (const d of [path.join(KIT, 'fonts'), ...dirs]) for (const f of globDirs(d, /^NotoSansSC.*\.(ttf|otf)$/i)) return { ok: true, path: f };
  return { ok: false };
}
function checkJianying() {
  const c = WIN ? ['D:\\JianyingPro', 'C:\\JianyingPro', path.join(HOME, 'AppData', 'Local', 'JianyingPro'), 'C:\\Program Files\\JianyingPro', 'D:\\Program Files\\JianyingPro']
    : ['/Applications/VideoFusion-macOS.app', '/Applications/剪映专业版.app', '/Applications/JianyingPro.app'];
  const hit = c.find(exists);
  return { ok: !!hit, path: hit || null };
}
function checkGpu() {
  const r = run('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader']);
  return r.ok ? { nvidia: true, name: r.out.trim().split(/\r?\n/)[0] } : { nvidia: false };
}

function checkAll() {
  const ff = checkFfmpeg();
  const py = checkPython();
  return {
    node: checkNode(), hyperframes: checkHyperframes(), browser: checkBrowser(), ffmpeg: ff, ffprobe: checkFfprobe(ff.best && ff.best.path),
    python: py, font: checkFont(), jianying: checkJianying(), gpu: checkGpu(),
  };
}

function writeEnv(s, need, spare) {
  const env = {
    updated: new Date().toISOString(), need, spare,
    ffmpeg: s.ffmpeg.best && s.ffmpeg.best.path, ffprobe: s.ffprobe.path || null, nvenc: !!(s.ffmpeg.best && s.ffmpeg.best.nvenc),
    python: s.python.best && s.python.best.cmd,
    pythonMusicgen: (s.python.all.find((x) => x.musicgen) || {}).cmd || null,
    font: s.font.path || null, hyperframes: s.hyperframes.path || null, browser: s.browser.path || null, gpu: s.gpu.nvidia,
  };
  fs.mkdirSync(path.dirname(ENV_FILE), { recursive: true }); fs.writeFileSync(ENV_FILE, JSON.stringify(env, null, 2));
  return env;
}

function report(s) {
  const L = [];
  const row = (ok, name, msg) => L.push(`${ok === true ? '✓' : ok === 'opt' ? '·' : '✗'} ${name}：${msg}`);
  row(s.node.ok, 'Node.js', `${s.node.version}${s.node.ok ? '' : `（要求 ${s.node.need}）`}`);
  row(s.hyperframes.ok || 'opt', 'HyperFrames(备用渲染，可选)', s.hyperframes.ok ? s.hyperframes.version : '没装');
  row(s.browser.ok || 'opt', '渲染浏览器(备用渲染，可选)', s.browser.ok ? s.browser.path : '没装');
  row(s.ffmpeg.ok, 'FFmpeg', s.ffmpeg.ok ? `${s.ffmpeg.best.path}（${s.ffmpeg.best.version}${s.ffmpeg.best.nvenc ? '，支持显卡编码' : ''}）` : '没有找到完整版' + (s.ffmpeg.others.length ? `；找到的版本缺滤镜：${s.ffmpeg.others.map((o) => path.basename(path.dirname(o.path)) + ' 缺 ' + o.missing.slice(0, 4).join('/')).join('；')}` : ''));
  row(s.ffprobe.ok, 'FFprobe', s.ffprobe.ok ? s.ffprobe.path : '未找到');
  row(s.python.ok, 'Python', s.python.best ? `${s.python.best.cmd.join(' ')}（${s.python.best.version}${s.python.ok ? '' : '，缺 numpy'}）` : '未找到');
  row(s.font.ok, '中文字体', s.font.ok ? s.font.path : '缺 Noto Sans SC');
  row(s.gpu.nvidia ? true : 'opt', '显卡', s.gpu.nvidia ? `${s.gpu.name}（渲染默认用显卡）` : '没检测到 NVIDIA 显卡，会用 CPU 出片，慢一些');
  row(s.jianying.ok ? true : 'opt', '剪映(可选)', s.jianying.ok ? s.jianying.path : '没找到。没有也能剪视频，只是字幕 SRT 要另外准备');
  const need = [], spare = ['hyperframes', 'browser'].filter((k) => !s[k].ok); // spare：可选的备用渲染组件里还没装的
  if (!s.ffmpeg.ok || !s.ffprobe.ok) need.push('ffmpeg');
  if (!s.python.ok) need.push('python');
  return { text: L.join('\n'), need, spare };
}

// ---------------- 主流程 ----------------
const s = checkAll();
const r = report(s), env = writeEnv(s, r.need, r.spare);
if (JSON_OUT) console.log(JSON.stringify({ status: s, env, need: r.need }, null, 2));
else console.log(r.text);
process.exitCode = r.need.length ? 1 : 0;
