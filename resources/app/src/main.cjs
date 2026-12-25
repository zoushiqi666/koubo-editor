// 口播剪辑台 · 桌面主程序：开窗口，后台跑本地服务，代办选文件、回收站、系统通知
const { app, BrowserWindow, Menu, Notification, dialog, shell, nativeTheme } = require('electron');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');

if (process.argv.includes('--render')) { require('./render.cjs'); return; } // 后台画帧用的单独进程
if (process.env.KB_DATA) app.setPath('userData', process.env.KB_DATA);
app.setAppUserModelId(process.execPath);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
Menu.setApplicationMenu(null);

const BAR = { dark: { color: '#17191e', symbolColor: '#c9ced8' }, light: { color: '#ffffff', symbolColor: '#475066' } }, DATA = app.getPath('userData');
const theme = () => { try { return JSON.parse(fs.readFileSync(path.join(DATA, 'settings.json'), 'utf8')).theme === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } };
let win, srv, url, tail = '', leaving = false;

const FILTERS = { video: [{ name: '视频', extensions: ['mp4', 'mov', 'mkv', 'flv', 'avi', 'm4v', 'webm', 'ts'] }], srt: [{ name: '字幕', extensions: ['srt'] }], music: [{ name: '音乐', extensions: ['mp3', 'wav', 'm4a', 'flac', 'aac'] }] };
const HOST = {
  pick: async (kind) => (await dialog.showOpenDialog(win, kind === 'dir' ? { properties: ['openDirectory', 'createDirectory'] } : { filters: [...(FILTERS[kind] || []), { name: '所有文件', extensions: ['*'] }], properties: ['openFile', ...(kind === 'music' ? ['multiSelections'] : [])] })).filePaths,
  trash: (dir) => shell.trashItem(path.resolve(dir)),
  notify: ({ title, body }) => { if (win.isFocused()) return; win.flashFrame(true); const n = new Notification({ title, body }); n.on('click', () => { win.show(); win.focus(); }); n.show(); },
  theme: (t) => { nativeTheme.themeSource = t; win.setTitleBarOverlay({ ...BAR[t], height: 46 }); win.setBackgroundColor(BAR[t].color); },
};

function serve() {
  return new Promise((ok, no) => {
    srv = spawn(process.execPath, [path.join(__dirname, 'server.mjs')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', KB_DATA: DATA }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true });
    for (const s of [srv.stdout, srv.stderr]) s.on('data', (b) => { tail = (tail + b).slice(-3000); if (process.env.KB_DEBUG) process.stdout.write(b); });
    srv.on('message', async (m) => { if (m.port) return ok(`http://127.0.0.1:${m.port}/`); let v, e; try { v = await HOST[m.name](m.arg); } catch (x) { e = x.message; } if (srv.connected) srv.send({ a: m.q, v, e }); });
    srv.on('exit', () => { if (leaving) return; no(new Error(tail)); if (win) { dialog.showErrorBox('口播剪辑台', '后台服务意外停了，请重新打开软件。工程已经自动保存。\n\n' + tail.slice(-800)); app.exit(1); } });
  });
}
async function busy() { try { return (await (await fetch(url + 'api/jobs', { method: 'POST', headers: { 'x-kb': '1' }, body: '{}' })).json()).busy; } catch { return false; } }
async function leave() {
  if (await busy()) { const r = await dialog.showMessageBox(win, { type: 'question', message: '还有任务没做完', detail: '现在退出会中断它，已经剪好的工程不受影响。', buttons: ['缩小到任务栏，继续做', '停止并退出', '取消'], defaultId: 0, cancelId: 2, noLink: true }); if (r.response === 0) return win.minimize(); if (r.response !== 1) return; }
  leaving = true; await Promise.race([win.webContents.executeJavaScript('window.__kb?.settle()').catch(() => {}), new Promise((r) => setTimeout(r, 4000))]); // 等自动保存写完
  spawnSync('taskkill', ['/pid', String(srv.pid), '/t', '/f'], { windowsHide: true }); app.exit(0);
}

if (!app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(async () => {
  try { url = await serve(); } catch (e) { dialog.showErrorBox('口播剪辑台打不开', e.message.slice(-1200)); return app.exit(1); }
  const t = theme(); nativeTheme.themeSource = t;
  win = new BrowserWindow({ width: 1500, height: 930, minWidth: 1100, minHeight: 680, show: false, title: '口播剪辑台', backgroundColor: BAR[t].color, titleBarStyle: 'hidden', titleBarOverlay: { ...BAR[t], height: 46 }, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false } });
  win.once('ready-to-show', () => { if (process.env.KB_HIDE) { win.setSkipTaskbar(true); win.setPosition(-6000, 0); win.showInactive(); } else win.show(); }); // KB_HIDE：测试时摆到屏幕外
  win.webContents.setWindowOpenHandler(({ url: u }) => { if (u.startsWith('https://')) shell.openExternal(u); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(url)) e.preventDefault(); });
  win.on('focus', () => win.flashFrame(false));
  win.on('close', (e) => { if (!leaving) { e.preventDefault(); leave(); } });
  win.loadURL(url);
});
