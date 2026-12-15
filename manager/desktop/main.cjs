const { app, BrowserWindow, dialog, session, shell } = require('electron');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { startService } = require('./service.cjs');

const origin = 'http://127.0.0.1:5187';
let service;
let quitting = false;

function openExternal(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
      shell.openExternal(parsed.href).catch(() => {});
    }
  } catch { /* Invalid addresses are ignored. */ }
}

async function start() {
  const manager = path.join(__dirname, '..');
  const frontend = app.isPackaged ? path.join(process.resourcesPath, 'dist') : path.join(manager, 'frontend', 'dist');
  if (!existsSync(path.join(frontend, 'index.html'))) {
    dialog.showErrorBox('Clean Your TV Manager could not start', 'The app interface is missing. Rebuild or reinstall the app and try again.');
    app.quit();
    return;
  }
  const command = app.isPackaged
    ? path.join(process.resourcesPath, 'manager-service', 'manager-service.exe')
    : path.join(manager, '.venv', 'Scripts', 'python.exe');
  const args = app.isPackaged ? ['--desktop'] : ['-m', 'backend', '--desktop'];
  try {
    service = await startService(command, args, { cwd: manager, env: { ...process.env, CYTV_FRONTEND_DIR: frontend } });
  } catch (error) {
    dialog.showErrorBox('Clean Your TV Manager could not start', `${error.message}\n\nClose any other copy of the manager or service and try again. If the problem continues, reinstall the app.`);
    app.quit();
    return;
  }
  service.once('exit', () => {
    if (!quitting) {
      dialog.showErrorBox('Local checker stopped', 'The local checker stopped unexpectedly. Close and reopen Clean Your TV Manager.');
      app.quit();
    }
  });
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  const window = new BrowserWindow({
    title: 'Clean Your TV Manager', width: 1440, height: 900, minWidth: 800, minHeight: 600,
    backgroundColor: '#131a1d', show: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true },
  });
  window.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  window.webContents.on('will-navigate', (event, url) => {
    try { if (new URL(url).origin === origin) return; } catch { /* Deny invalid URLs. */ }
    event.preventDefault();
    openExternal(url);
  });
  window.once('ready-to-show', () => window.show());
  await window.loadURL(origin);
}

if (require('electron-squirrel-startup')) {
  app.quit();
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId('com.squirrel.CleanYourTVManager.CleanYourTVManager');
  app.on('second-instance', () => {
    const window = BrowserWindow.getAllWindows()[0];
    if (window) { if (window.isMinimized()) window.restore(); window.focus(); }
  });
  app.on('before-quit', () => { quitting = true; if (service) service.kill(); });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(start).catch(() => {
    dialog.showErrorBox('Clean Your TV Manager could not start', 'The app window could not be opened. Close the app and try again.');
    app.quit();
  });
}
