import type { PalRenderer } from "./pal";

export interface DesktopPal {
  shape(rows: number[]): void;
  move(x: number, y: number): void;
}

export function attachPalInput(canvas: HTMLCanvasElement, pal: PalRenderer, label: HTMLElement, desktop?: DesktopPal) {
  const win = canvas.ownerDocument.defaultView!;
  if (!desktop) {
    canvas.onclick = () => pal.pet();
    return;
  }

  const { move: moveWindow } = desktop;
  // The native hit region is optional. A canvas readback failure should
  // still leave a visible, draggable companion.
  const refresh = createShapeUpdater(canvas, label, desktop);
  const updateShape = () => {
    try {
      refresh();
    } catch (error) {
      console.warn("Pal could not update the click-through area", error);
      win.removeEventListener("resize", updateShape);
      pal.onDraw = undefined;
    }
  };
  pal.onDraw = updateShape;
  win.addEventListener("resize", updateShape);
  updateShape();
  let down: { id: number; x: number; y: number; left: number; top: number } | undefined;
  let dragging = false;
  canvas.onpointerdown = event => {
    if (down || event.button !== 0 || !event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    down = { id: event.pointerId, x: event.screenX, y: event.screenY, left: win.screenX, top: win.screenY };
    canvas.style.cursor = "grabbing";
  };
  function move(event: PointerEvent) {
    if (!down || down.id !== event.pointerId) return;
    const dx = event.screenX - down.x, dy = event.screenY - down.y;
    if (!dragging && Math.hypot(dx, dy) < 5) return;
    if (!dragging) pal.react("drag");
    dragging = true;
    moveWindow(down.left + dx, down.top + dy);
  }
  function finish(event: PointerEvent) {
    if (!down || down.id !== event.pointerId) return;
    if (event.type === "pointerup") move(event);
    if (dragging) pal.react("drop");
    else if (event.type === "pointerup") pal.pet();
    dragging = false;
    down = undefined;
    canvas.style.cursor = "grab";
  }
  canvas.onpointermove = move;
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finish;
}
// Downsample the silhouette into horizontal strips in window coordinates.
// Leave a small margin for antialiasing and movement between frames.
function createShapeUpdater(canvas: HTMLCanvasElement, label: HTMLElement, desktop: DesktopPal) {
  const mask = canvas.ownerDocument.createElement("canvas");
  const win = canvas.ownerDocument.defaultView!;
  const context = mask.getContext("2d", { willReadFrequently: true });
  const step = 4;
  let previous = "";
  return () => {
    const width = Math.ceil(win.innerWidth / step);
    const height = Math.ceil(win.innerHeight / step);
    // A newly opened Electron window may have no layout until its first resize.
    if (!context || !width || !height || typeof desktop.shape !== "function") return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (mask.width !== width || mask.height !== height) {
      mask.width = width;
      mask.height = height;
    }
    context.clearRect(0, 0, width, height);
    context.drawImage(canvas, rect.x/step, rect.y/step, rect.width/step, rect.height/step);
    if (label.textContent) {
      const hint = label.getBoundingClientRect();
      context.fillRect(hint.x/step, hint.y/step, hint.width/step, hint.height/step);
    }
    const pixels = context.getImageData(0, 0, width, height).data;
    const rows: number[] = [];
    for (let y = 0; y < height; y++) {
      let start = -1;
      for (let x = 0; x <= width; x++) {
        if (x < width && pixels[4 * (y * width + x) + 3]) {
          if (start < 0) start = x;
        } else if (start >= 0) {
          const left = Math.max(0, start * step - 3);
          rows.push(left, Math.max(0, y * step - 4), x * step + 3 - left);
          start = -1;
        }
      }
    }
    const signature = rows.join(",");
    if (signature === previous) return;
    previous = signature;
    desktop.shape(rows);
  };
}
