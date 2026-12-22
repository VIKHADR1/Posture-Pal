import { attachPalInput, type DesktopPal } from "./pal-input";
import { PalRenderer, type PalState } from "./pal";

interface CompanionHost extends Window {
  desktopPal?: DesktopPal;
  documentPictureInPicture?: {
    requestWindow(options: { width: number; height: number }): Promise<Window>;
  };
}

export class PalPictureInPicture {
  private pipWindow: Window | null = null;
  private renderer: PalRenderer | null = null;
  private label: HTMLElement | null = null;

  constructor(private readonly onOpenChange: (isOpen: boolean) => void) {}

  get isOpen() {
    return !!this.pipWindow && !this.pipWindow.closed;
  }

  async open(state: PalState, message: string, theme: "light" | "dark") {
    const host = window as CompanionHost;
    const pip = host.desktopPal
      ? window.open("about:blank", "pal")
      : await host.documentPictureInPicture?.requestWindow({ width: 150, height: 150 });
    if (!pip) throw new Error(host.desktopPal
      ? "The desktop window was blocked. Quit and reopen Posture Pal."
      : "Open Posture Pal in Chrome, Edge or the desktop app to float Pal.");
    this.pipWindow = pip;
    try {
      const doc = pip.document;
      doc.title = "Posture Pal";
      const style = doc.createElement("style");
      style.textContent = `
        body { margin:0;display:grid;place-items:center;height:100dvh;overflow:hidden;
          background:${host.desktopPal ? "transparent" : "var(--paper)"};--paper:#fff9ec }
        :root[data-theme=dark] body { --paper:#1e2c30 }
        canvas {cursor:grab;touch-action:none;user-select:none;width:min(100vw,100dvh);height:min(100vw,100dvh)}
        [role=status] {pointer-events:none;position:absolute;top:2px;background:#ffdbb5;color:#42251d;
          border:1.5px solid;border-radius:20px;padding:2px 7px;font:bold min(12px,10dvh,8vw) system-ui}
        [role=status]:empty {display:none}
        body:has([role=status]:not(:empty)) canvas {height:min(100vw,85dvh);width:min(100vw,85dvh);translate:0 8dvh}
      `;
      doc.head.append(style);
      const canvas = doc.createElement("canvas");
      canvas.setAttribute("role","img");
      this.label = doc.createElement("div");
      this.label.setAttribute("role","status");
      doc.body.replaceChildren(canvas,this.label);
      this.renderer = new PalRenderer(canvas, 400);
      attachPalInput(canvas, this.renderer, this.label, host.desktopPal);
      this.setTheme(theme);
      this.setState(state,message);
      pip.addEventListener("pagehide", () => {
        if (this.pipWindow === pip) this.clear();
      }, { once:true });
      this.onOpenChange(true);
    } catch (error) {
      this.close();
      throw error;
    }
  }

  close() {
    const pip = this.pipWindow;
    this.clear();
    pip?.close();
  }

  private clear() {
    this.renderer?.destroy();
    this.renderer = this.label = this.pipWindow = null;
    this.onOpenChange(false);
  }

  setState(state: PalState, message: string) {
    if (!this.isOpen || !this.label) return;
    this.label.textContent = state === "slouching" ? "Sit up straight!" : "";
    this.label.setAttribute("aria-label",message);
    this.renderer?.setState(state);
  }

  setTheme(theme: "light" | "dark") {
    if (this.isOpen) this.pipWindow!.document.documentElement.dataset.theme = theme;
  }
}