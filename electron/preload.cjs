// electron/preload.cjs
const { contextBridge } = require('electron');

// Expose safe APIs to the renderer window if needed in the future
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
});

