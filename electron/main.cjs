// electron/main.cjs
const { app, BrowserWindow, Menu, clipboard, ipcMain, screen, shell } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');
const fs = require('fs');

const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
const rootDir = app.isPackaged ? app.getAppPath() : path.resolve(__dirname, '..');

let mainWindow = null;
const spawnedProcesses = [];

/**
 * Ensure node from user environment (like ~/.nvm) is reachable in GUI mode
 */
function resolveNodePath() {
  const home = process.env.HOME || '';
  const candidates = [];
  const nvmDir = path.join(home, '.nvm', 'versions', 'node');
  if (fs.existsSync(nvmDir)) {
    try {
      const versions = fs.readdirSync(nvmDir).sort();
      if (versions.length > 0) {
        candidates.push(path.join(nvmDir, versions[versions.length - 1], 'bin'));
      }
    } catch {}
  }
  candidates.push('/usr/local/bin', '/usr/bin', path.join(home, '.local', 'bin'));
  return candidates.filter(fs.existsSync).join(':');
}

/**
 * Path of the live repo, recorded at build time by scripts/write-repo-root.js.
 * PREP_REPO_ROOT overrides it.
 */
function resolveRepoRoot() {
  if (process.env.PREP_REPO_ROOT) return process.env.PREP_REPO_ROOT;
  try {
    const { repoRoot } = JSON.parse(fs.readFileSync(path.join(__dirname, 'repo-root.json'), 'utf8'));
    return repoRoot;
  } catch {
    return null;
  }
}

/**
 * Set up database directory and return environment overrides for packaged apps.
 */
function setupDatabaseEnv() {
  if (!app.isPackaged) {
    return {};
  }

  // All data is in the hosted Postgres (DATABASE_URL in frontend/.env). Prefer the live repo
  // for content to sync and for Claude's CLAUDE.md, skills and scripts.
  const repoRoot = resolveRepoRoot();
  if (repoRoot && fs.existsSync(path.join(repoRoot, 'CLAUDE.md'))) {
    return {
      CONTENT_ROOT: repoRoot,
    };
  }
  return {};
}

const extraPath = resolveNodePath();
const dbOverrides = setupDatabaseEnv();

// The server keeps its cache here between launches (frontend/server/lib/disk-cache.ts): the OS's
// per-user app-data folder, fixed to "Preparation" so dev, packaged and any repo location share it.
// Linux ~/.config/Preparation · macOS ~/Library/Application Support/Preparation · Windows %APPDATA%\Preparation
const cacheDir = path.join(app.getPath('appData'), 'Preparation', 'cache');

const serviceEnv = {
  ...process.env,
  ...dbOverrides,
  PREP_CACHE_DIR: cacheDir,
  PATH: extraPath ? `${extraPath}:${process.env.PATH || ''}` : process.env.PATH,
  PORT: '9121',
};

/**
 * Check if an HTTP service is responding on a given port.
 */
function isPortReady(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const req = http.get({ host, port, path: '/' }, (res) => {
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

/**
 * Wait until a port is responding, retrying every intervalMs up to maxWaitMs.
 */
async function waitForPort(port, maxWaitMs = 45000, intervalMs = 800) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (await isPortReady(port)) {
      return true;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

/**
 * Spawn a command in a detached process group so child processes can be terminated cleanly.
 */
function spawnService(cmd, args, cwd) {
  const proc = spawn(cmd, args, {
    cwd,
    shell: true,
    detached: process.platform !== 'win32',
    stdio: 'inherit',
    env: serviceEnv,
  });

  spawnedProcesses.push(proc);
  return proc;
}

/**
 * Gracefully kill all spawned child processes.
 */
function killAllServices() {
  for (const proc of spawnedProcesses) {
    if (!proc || proc.killed) continue;
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', proc.pid, '/f', '/t']);
      } else {
        process.kill(-proc.pid, 'SIGTERM');
      }
    } catch {
      try {
        proc.kill('SIGTERM');
      } catch {
        // Process might have already exited
      }
    }
  }
}

async function startServices() {
  // One Next.js app serves the dashboard and the prep API (pages/api) on 9121
  if (await isPortReady(9121)) {
    console.log('ℹ️ [Electron] Prep app already running on port 9121.');
    return;
  }
  if (isDev) {
    console.log('🚀 [Electron] Spawning the prep app (dev)...');
    spawnService('pnpm', ['--dir', 'frontend', 'dev'], rootDir);
  } else {
    console.log('🚀 [Electron] Spawning the prep app (prod)...');
    const nextCli = path.join(rootDir, 'frontend', 'node_modules', 'next', 'dist', 'bin', 'next');
    const frontendCwd = path.join(rootDir, 'frontend');
    spawnService('node', [JSON.stringify(nextCli), 'start', '-p', '9121', '-H', '127.0.0.1'], frontendCwd);
  }
}

const APP_ORIGINS = new Set(['http://localhost:9121', 'http://127.0.0.1:9121']);

function isAppUrl(url) {
  if (url.startsWith('data:')) return true;
  try {
    return APP_ORIGINS.has(new URL(url).origin);
  } catch {
    return false;
  }
}

const CHROME_BINARIES = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'];

/**
 * Open a URL in Chrome; fall back to the system default browser if Chrome isn't installed.
 */
function openInChrome(url) {
  if (!/^(https?|mailto):/i.test(url)) return;
  const chrome = process.platform === 'linux' ? CHROME_BINARIES.find(fs.existsSync) : null;
  if (chrome && !url.startsWith('mailto:')) {
    try {
      const proc = spawn(chrome, [url], { detached: true, stdio: 'ignore' });
      proc.on('error', () => shell.openExternal(url));
      proc.unref();
      return;
    } catch {
      // fall through
    }
  }
  shell.openExternal(url);
}

/**
 * The voice chat's floating window (frontend/lib/voice/float.ts), bottom right on the screen the
 * mouse is on. On Wayland apps can't stay on top, so start.sh runs the app with --ozone-platform=x11.
 */
function floatOptions() {
  const [width, height] = [380, 300];
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  return {
    width,
    height,
    x: workArea.x + workArea.width - width - 24,
    y: workArea.y + workArea.height - height - 24,
    minWidth: 280,
    minHeight: 200,
    title: 'Lara',
    frame: false,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#09090b',
  };
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: 'Preparation — Full Stack SDE-2 Workspace',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#09090b', // Matches dark mode zinc/slate
    // No OS title bar or menu bar: the app header is the title bar (drag region + window buttons)
    frame: false,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false, // Lara listens and talks while another app is in front
    },
  });

  // Open maximized for the most visible height
  mainWindow.maximize();
  mainWindow.show();

  // The menu is gone (Menu.setApplicationMenu(null)), and its reload shortcuts with it: add them back.
  // Ctrl+R / F5 = reload, Ctrl+Shift+R / Ctrl+F5 = force reload (ignore the HTTP cache).
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = input.key.toLowerCase();
    const isReload = (input.control && key === 'r') || key === 'f5';
    if (!isReload) return;
    event.preventDefault();
    if (input.shift || (input.control && key === 'f5')) mainWindow.webContents.reloadIgnoringCache();
    else mainWindow.webContents.reload();
  });

  const sendMaximized = () => mainWindow?.webContents.send('window:maximized-change', mainWindow.isMaximized());
  mainWindow.on('maximize', sendMaximized);
  mainWindow.on('unmaximize', sendMaximized);

  // Display initial loading state while servers spin up
  const loadingHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body {
            background-color: #09090b;
            color: #f4f4f5;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100vh;
            margin: 0;
          }
          .spinner {
            width: 44px;
            height: 44px;
            border: 4px solid #27272a;
            border-top: 4px solid #3b82f6;
            border-radius: 50%;
            animation: spin 0.9s linear infinite;
            margin-bottom: 20px;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          h2 { font-size: 20px; font-weight: 600; margin: 0 0 8px 0; }
          p { color: #a1a1aa; font-size: 14px; margin: 0; }
        </style>
      </head>
      <body>
        <div class="spinner"></div>
        <h2>Starting Preparation App...</h2>
        <p>Launching the prep app (Next.js, with its API)</p>
      </body>
    </html>
  `;

  mainWindow.loadURL('data:text/html;charset=UTF-8,' + encodeURIComponent(loadingHtml));

  // External links (target=_blank, window.open, or plain navigation away from
  // the app) open in Chrome instead of a new Electron window.
  mainWindow.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (frameName === 'lara-float' && url === 'about:blank') return { action: 'allow', overrideBrowserWindowOptions: floatOptions() };
    if (isAppUrl(url)) return { action: 'allow' };
    openInChrome(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('did-create-window', (win, { frameName }) => {
    if (frameName !== 'lara-float') return;
    win.setAlwaysOnTop(true, 'floating');
    win.setVisibleOnAllWorkspaces(true);
    win.showInactive(); // never takes the keyboard from the app you're typing in
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isAppUrl(url)) return;
    event.preventDefault();
    openInChrome(url);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Window buttons drawn in the app header (electron/preload.cjs → windowControls)
const senderWindow = (event) => BrowserWindow.fromWebContents(event.sender);
ipcMain.on('window:minimize', (event) => senderWindow(event)?.minimize());
ipcMain.on('window:toggle-maximize', (event) => {
  const win = senderWindow(event);
  if (!win) return;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
});
ipcMain.on('window:close', (event) => senderWindow(event)?.close());
ipcMain.on('window:force-reload', (event) => event.sender.reloadIgnoringCache());
// Only the app's own pages may read the clipboard
ipcMain.handle('clipboard:read', (event) =>
  APP_ORIGINS.has(event.senderFrame?.origin) ? clipboard.readText() : null
);
ipcMain.handle('window:is-maximized', (event) => Boolean(senderWindow(event)?.isMaximized()));

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  createMainWindow();

  // Start background services
  await startServices();

  // Wait for frontend (port 9121) to respond
  console.log('⏳ [Electron] Waiting for Next.js on http://127.0.0.1:9121 ...');
  const ready = await waitForPort(9121, 60000);

  if (ready && mainWindow) {
    console.log('✅ [Electron] App is ready! Loading desktop view...');
    mainWindow.loadURL('http://localhost:9121');
  } else if (mainWindow) {
    console.error('❌ [Electron] Timed out waiting for frontend.');
    mainWindow.loadURL(
      'data:text/html;charset=UTF-8,' +
        encodeURIComponent('<h2>Failed to connect to Frontend (port 9121)</h2><p>Check the console logs.</p>')
    );
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  console.log('🛑 [Electron] Quitting. Terminating background services...');
  killAllServices();
});

process.on('SIGINT', () => {
  killAllServices();
  process.exit(0);
});

process.on('SIGTERM', () => {
  killAllServices();
  process.exit(0);
});

