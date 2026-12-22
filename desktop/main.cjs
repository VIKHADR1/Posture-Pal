const { app, BrowserWindow, screen, ipcMain } = require("electron");
const path = require("node:path");

const icon = path.join(__dirname, "pal.ico");
app.setName("Posture Pal");
if (process.platform === "win32") app.setAppUserModelId("PosturePal.Desktop");

app.whenReady().then(() => {
  const main = new BrowserWindow({
    icon, width: 1150, height: 760, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), backgroundThrottling: false }
  });
  main.webContents.on("will-navigate", event => event.preventDefault());
  main.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (url !== "about:blank" || frameName !== "pal") return { action: "deny" };
    const area = screen.getDisplayMatching(main.getBounds()).workArea;
    const size = 150;
    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        x: area.x + area.width - size, y: area.y + area.height - size,
        icon, width: size, height: size, transparent: true, frame: false,
        alwaysOnTop: true, resizable: false, focusable: false,
        skipTaskbar: true, hasShadow: false, backgroundColor: "#00000000"
      }
    };
  });
  let position;
  main.webContents.on("did-create-window", pal => {
    const [width, height] = pal.getSize();
    // Use native hit regions. Never disable mouse input on the whole window.
    const shape = (event, rows) => {
      if (event.sender !== main.webContents || process.platform !== "win32") return;
      if (!Array.isArray(rows) || rows.length > 1024 || rows.length % 3 ||
          !rows.every(value => Number.isInteger(value) && value >= 0 && value <= 256)) return;
      const rectangles = [];
      for (let i = 0; i < rows.length; i += 3) {
        rectangles.push({ x: rows[i], y: rows[i+1], width: rows[i+2], height: 12 });
      }
      if (!pal.isDestroyed()) pal.setShape(rectangles);
    };
    const move = (event, x, y) => {
      if (event.sender !== main.webContents || !Number.isFinite(x) || !Number.isFinite(y)) return;
      place(Math.round(x), Math.round(y));
    };
    function place(x, y) {
      const area = screen.getDisplayNearestPoint({
        x: x + Math.floor(width / 2), y: y + Math.floor(height / 2)
      }).workArea;
      position = {
        x: Math.max(area.x, Math.min(x, area.x + area.width - width)),
        y: Math.max(area.y, Math.min(y, area.y + area.height - height))
      };
      // Keep dimensions fixed across fractional display scale conversions.
      pal.setBounds({ ...position, width, height });
    }
    ipcMain.on("pal-shape", shape);
    ipcMain.on("pal-move", move);
    const area = screen.getDisplayMatching(main.getBounds()).workArea;
    place(position?.x ?? area.x + area.width - width, position?.y ?? area.y + area.height - height);
    const reposition = () => place(position.x, position.y);
    screen.on("display-removed", reposition);
    screen.on("display-metrics-changed", reposition);
    const closePal = () => pal.destroy();
    main.once("closed", closePal);
    pal.once("closed", () => {
      main.removeListener("closed", closePal);
      ipcMain.off("pal-shape", shape);
      ipcMain.off("pal-move", move);
      screen.off("display-removed", reposition);
      screen.off("display-metrics-changed", reposition);
    });
  });
  main.loadFile(path.join(__dirname, "app/desktop.html"));
});
app.on("window-all-closed", () => app.quit());
