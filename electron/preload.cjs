const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mindampElectron', {
  isDesktop: true,
  setIgnoreMouseEvents: (ignore) => {
    ipcRenderer.send('mindamp:set-ignore-mouse', ignore);
  },
  moveWindowBy: (dx, dy) => {
    ipcRenderer.send('mindamp:move-window', { dx, dy });
  },
  setAlwaysOnTop: (enabled) => {
    ipcRenderer.send('mindamp:set-always-on-top', enabled);
  },
  closeApp: () => {
    ipcRenderer.send('mindamp:close-window');
  },
});
