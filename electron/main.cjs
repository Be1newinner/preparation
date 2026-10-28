// electron/main.cjs
const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');

const isDev = process.env.NODE_ENV !== 'production';
const rootDir = path.resolve(__dirname, '..');

let mainWindow = null;
const spawnedProcesses = [];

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
    env: {
      ...process.env,
      PORT: '9120',
      FRONTEND_PORT: '9121',
    },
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
      spawnService('node', ['backend/dist/index.js'], rootDir);
    }

    if (!frontendAlreadyUp) {
      console.log('🚀 [Electron] Spawning Frontend (prod)...');
      spawnService('pnpm', ['--dir', 'frontend', 'start'], rootDir);
    }
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: 'Preparation — Full Stack SDE-2 Workspace',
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

