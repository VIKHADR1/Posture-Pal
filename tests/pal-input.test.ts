import { expect, it, vi } from "vitest";
import { attachPalInput } from "../src/ui/pal-input";
import type { PalRenderer } from "../src/ui/pal";

it("waits for a usable window before reading the floating Pal silhouette", () => {
  const win = Object.assign(new EventTarget(), { innerWidth: 0, innerHeight: 150 });
  const context = {
    clearRect: vi.fn(), drawImage: vi.fn(),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(38 * 38 * 4).fill(255) })),
  };
  const canvas = {
    ownerDocument: { defaultView: win, createElement: () => ({ getContext: () => context }) },
    getBoundingClientRect: () => ({ x: 0, y: 0, width: 150, height: 150 }),
  } as unknown as HTMLCanvasElement;
  const desktop = { shape: vi.fn(), move: vi.fn() };
  attachPalInput(canvas, {} as PalRenderer, { textContent: "" } as HTMLElement, desktop);
  expect(context.getImageData).not.toHaveBeenCalled();
  win.innerWidth = 150;
  win.dispatchEvent(new Event("resize"));
  expect(desktop.shape).toHaveBeenCalledOnce();
});
