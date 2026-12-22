const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopPal", {
  shape: rows => ipcRenderer.send("pal-shape", rows),
  move: (x, y) => ipcRenderer.send("pal-move", x, y),
});
