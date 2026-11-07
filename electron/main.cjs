// electron/main.cjs
const { app, BrowserWindow, shell } = require('electron');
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

  // In packaged mode, store writable SQLite db in userData if DATABASE_URL not set
  if (process.env.DATABASE_URL) {
    return {};
  }

  // Prefer the live repo: the nightly lesson, team and scripts all write there,
  // and Claude needs its CLAUDE.md, skills and scripts.
  const repoRoot = resolveRepoRoot();
  if (repoRoot && fs.existsSync(path.join(repoRoot, 'db', 'app.db'))) {
    return {
      DATABASE_URL: `file:${path.join(repoRoot, 'db', 'app.db')}`,
      VECTOR_DB_PATH: path.join(repoRoot, 'db', 'vectors.db'),
      DOCUMENT_STORE_DIR: path.join(repoRoot, 'db', 'jsons'),
      CONTENT_ROOT: repoRoot,
    };
  }

  const userDataDbDir = path.join(app.getPath('userData'), 'db');
  if (!fs.existsSync(userDataDbDir)) {
    fs.mkdirSync(userDataDbDir, { recursive: true });
  }

  const userAppDb = path.join(userDataDbDir, 'app.db');
  const templateAppDb = path.join(rootDir, 'db', 'app.db');
  if (!fs.existsSync(userAppDb) && fs.existsSync(templateAppDb)) {
    try {
      fs.copyFileSync(templateAppDb, userAppDb);
    } catch (e) {
      console.warn('⚠️ Could not copy initial app.db to userData:', e);
    }
  }

  const userVectorsDb = path.join(userDataDbDir, 'vectors.db');
  const templateVectorsDb = path.join(rootDir, 'db', 'vectors.db');
  if (!fs.existsSync(userVectorsDb) && fs.existsSync(templateVectorsDb)) {
    try {
      fs.copyFileSync(templateVectorsDb, userVectorsDb);
    } catch (e) {
      console.warn('⚠️ Could not copy initial vectors.db to userData:', e);
    }
  }

  return {
    DATABASE_URL: `file:${userAppDb}`,
    VECTOR_DB_PATH: userVectorsDb,
  };
}

const extraPath = resolveNodePath();
const dbOverrides = setupDatabaseEnv();

const serviceEnv = {
  ...process.env,
  ...dbOverrides,
  PATH: extraPath ? `${extraPath}:${process.env.PATH || ''}` : process.env.PATH,
  PORT: '9120',
  FRONTEND_PORT: '9121',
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
  const backendAlreadyUp = await isPortReady(9120);
  const frontendAlreadyUp = await isPortReady(9121);

  if (isDev) {
    if (!backendAlreadyUp) {
      console.log('🚀 [Electron] Spawning Backend (dev)...');
      spawnService('pnpm', ['--dir', 'backend', 'dev'], rootDir);
    } else {
      console.log('ℹ️ [Electron] Backend already running on port 9120.');
    }

    if (!frontendAlreadyUp) {
      console.log('🚀 [Electron] Spawning Frontend (dev)...');
      spawnService('pnpm', ['--dir', 'frontend', 'dev'], rootDir);
    } else {
      console.log('ℹ️ [Electron] Frontend already running on port 9121.');
    }
  } else {
    // Production mode
    if (!backendAlreadyUp) {
      console.log('🚀 [Electron] Spawning Backend (prod)...');
      const backendScript = path.join(rootDir, 'backend', 'dist', 'index.js');
      const backendCwd = path.join(rootDir, 'backend');
      spawnService('node', [JSON.stringify(backendScript)], backendCwd);
    } else {
      console.log('ℹ️ [Electron] Backend already running on port 9120.');
    }

    if (!frontendAlreadyUp) {
      console.log('🚀 [Electron] Spawning Frontend (prod)...');
      const nextCli = path.join(rootDir, 'frontend', 'node_modules', 'next', 'dist', 'bin', 'next');
      const frontendCwd = path.join(rootDir, 'frontend');
      spawnService('node', [JSON.stringify(nextCli), 'start', '-p', '9121'], frontendCwd);
    } else {
      console.log('ℹ️ [Electron] Frontend already running on port 9121.');
    }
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

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: 'Preparation — Full Stack SDE-2 Workspace',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#09090b', // Matches dark mode zinc/slate
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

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
        <p>Launching Next.js frontend and Express backend</p>
      </body>
    </html>
  `;

  mainWindow.loadURL('data:text/html;charset=UTF-8,' + encodeURIComponent(loadingHtml));

  // External links (target=_blank, window.open, or plain navigation away from
  // the app) open in Chrome instead of a new Electron window.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url)) return { action: 'allow' };
    openInChrome(url);
    return { action: 'deny' };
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

app.whenReady().then(async () => {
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

