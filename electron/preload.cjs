// electron/preload.cjs
const { contextBridge, ipcRenderer } = require('electron');

// Safe APIs for the renderer. The window is frameless, so the app header draws its own
// minimize / maximize / close buttons (frontend/components/window-controls.tsx).
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  windowControls: {
    minimize: () => ipcRenderer.send('window:minimize'),
    toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
    /** In front, also when minimized (frontend/components/lara-link.tsx). */
    show: () => ipcRenderer.send('window:show'),
    close: () => ipcRenderer.send('window:close'),
    /** Reload the page, bypassing the HTTP cache (same as Ctrl+Shift+R). */
    forceReload: () => ipcRenderer.send('window:force-reload'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
    /** Calls back with true/false whenever the window is maximized or restored; returns an unsubscribe. */
    onMaximizedChange: (callback) => {
      const listener = (_event, maximized) => callback(maximized);
      ipcRenderer.on('window:maximized-change', listener);
      return () => ipcRenderer.removeListener('window:maximized-change', listener);
    },
  },
});
