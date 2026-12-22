import { PalRenderer, type PalState } from "./pal";

interface DocumentPictureInPictureApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
}

type WindowWithDocumentPictureInPicture = Window & {
  documentPictureInPicture?: DocumentPictureInPictureApi;
};

export class PalPictureInPicture {
  private pipWindow: Window | null = null;
  private renderer: PalRenderer | null = null;
  private stateLabel: HTMLElement | null = null;
  private messageLabel: HTMLElement | null = null;
  private readonly onOpenChange: (isOpen: boolean) => void;

  constructor(onOpenChange: (isOpen: boolean) => void) {
    this.onOpenChange = onOpenChange;
  }

  get isOpen(): boolean {
    return this.pipWindow !== null && !this.pipWindow.closed;
  }

  async open(state: PalState, message: string, theme: "light" | "dark"): Promise<void> {
    if (this.isOpen) {
      this.pipWindow?.focus();
      return;
    }

    const api = (window as WindowWithDocumentPictureInPicture)
      .documentPictureInPicture;
    if (!api) {
      throw new Error(
        "Floating Pal is supported in Chrome and Edge. Keep this tab open and enable notifications for alerts in other tabs.",
      );
    }

    let pipWindow: Window;
    try {
      pipWindow = await api.requestWindow({ width: 260, height: 330 });
    } catch (error) {
      const reason = error instanceof Error ? ` (${error.message})` : "";
      throw new Error(
        `Your browser couldn't open the floating Pal window. Try a regular Chrome or Edge window and click again.${reason}`,
      );
    }
    this.pipWindow = pipWindow;
    try {
      this.renderWindow(pipWindow, state, message, theme);
      pipWindow.addEventListener("pagehide", this.handleWindowClosed, { once: true });
      this.onOpenChange(true);
    } catch (error) {
      this.close();
      throw error;
    }
  }

  close(): void {
    if (!this.pipWindow) return;
    const pipWindow = this.pipWindow;
    this.handleWindowClosed();
    pipWindow.close();
  }

  setState(state: PalState, message: string): void {
    if (!this.isOpen) return;
    this.renderer?.setState(state);
    this.messageLabel!.textContent = message;
    this.stateLabel!.textContent = state[0].toUpperCase() + state.slice(1);
    const stage = this.pipWindow!.document.getElementById("pip-pal-stage");
    if (stage) stage.dataset.state = state;
    const zzz = this.pipWindow!.document.getElementById("pip-zzz");
    if (zzz) zzz.hidden = state !== "sleepy" && state !== "snoozed";
  }

  setTheme(theme: "light" | "dark"): void {
    if (this.pipWindow) {
      this.pipWindow.document.documentElement.dataset.theme = theme;
    }
  }

  private renderWindow(
    pipWindow: Window,
    state: PalState,
    message: string,
    theme: "light" | "dark",
  ): void {
    const doc = pipWindow.document;
    doc.documentElement.lang = "en";
    doc.documentElement.dataset.theme = theme;
    doc.title = "Posture Pal — always nearby";

    const style = doc.createElement("style");
    style.textContent = `
      :root { color-scheme: light; --bg:#f4f0e7; --card:#fffaf0; --ink:#352e35; --muted:#746b68; --line:#e6d9c8; --accent:#b85f44; --soft:#f5e4d1; }
      :root[data-theme="dark"] { color-scheme:dark; --bg:#202522; --card:#29302b; --ink:#f4ecdf; --muted:#b4b1a4; --line:#424a41; --accent:#f0a36b; --soft:#384139; }
      * { box-sizing:border-box; }
      body { margin:0; padding:14px; min-width:220px; background:var(--bg); color:var(--ink); font:13px "Segoe UI",sans-serif; }
      .shell { display:grid; gap:9px; }
      header { display:flex; align-items:center; justify-content:space-between; }
      .brand { color:var(--muted); font:600 10px ui-monospace,monospace; letter-spacing:1.2px; }
      .close { display:grid; width:27px; height:27px; place-items:center; border:1px solid var(--line); border-radius:50%; color:var(--muted); background:var(--card); cursor:pointer; font-size:17px; }
      .mood { display:flex; align-items:center; gap:7px; color:var(--accent); font:600 10px ui-monospace,monospace; text-transform:uppercase; letter-spacing:.8px; }
      .dot { width:7px; height:7px; border-radius:50%; background:currentColor; box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 16%,transparent); }
      .stage { position:relative; height:151px; display:grid; place-items:center; overflow:hidden; border:1px solid var(--line); border-radius:13px; background:radial-gradient(ellipse at 50% 78%,var(--soft),var(--card) 70%); }
      .stage:after { content:""; position:absolute; width:65px; height:7px; bottom:14px; border-radius:50%; background:color-mix(in srgb,var(--ink) 13%,transparent); }
      canvas { z-index:1; width:128px; height:128px; image-rendering:pixelated; transform-origin:50% 80%; animation:bob 3s ease-in-out infinite; transition:transform .4s ease,filter .4s ease; }
      .stage[data-state="slouching"] canvas { transform:rotate(10deg) translateY(6px); }
      .stage[data-state="sleepy"] canvas { transform:translateY(5px) scale(.94); filter:saturate(.72); }
      .stage[data-state="snoozed"] canvas { transform:translateY(7px) scale(.91); filter:saturate(.55); }
      .zzz { position:absolute; z-index:2; top:15px; right:47px; color:var(--accent); font:600 12px ui-monospace,monospace; animation:drift 2s ease-in-out infinite; }
      .zzz[hidden] { display:none; }
      .message { min-height:51px; padding:11px 12px; border:1px solid var(--line); border-radius:10px; background:var(--card); color:var(--ink); font-size:12px; line-height:1.5; }
      footer { color:var(--muted); text-align:center; font-size:9px; line-height:1.45; }
      @keyframes bob { 0%,100% { translate:0 0; } 50% { translate:0 -3px; } }
      @keyframes drift { 0%,100% { transform:translateY(2px); opacity:.6; } 50% { transform:translate(3px,-4px); opacity:1; } }
      @media (prefers-reduced-motion:reduce) { *,*:before,*:after { animation:none !important; transition:none !important; } }
    `;

    const shell = doc.createElement("main");
    shell.className = "shell";
    shell.innerHTML = `
      <header>
        <span class="brand">POSTURE PAL</span>
        <button class="close" type="button" aria-label="Close floating Pal">×</button>
      </header>
      <div class="mood"><span class="dot" aria-hidden="true"></span><span id="pip-state">Happy</span></div>
      <div class="stage" id="pip-pal-stage" data-state="happy">
        <canvas id="pip-pal-canvas" width="128" height="128" role="img" aria-label="Pixel-art fox pal"></canvas>
        <span class="zzz" id="pip-zzz" aria-hidden="true" hidden>z z z</span>
      </div>
      <div class="message" id="pip-message" role="status" aria-live="polite"></div>
      <footer>Camera and posture tracking stay on your Posture Pal tab.</footer>
    `;
    doc.head.replaceChildren(style);
    doc.body.replaceChildren(shell);

    const canvasElement = doc.getElementById("pip-pal-canvas");
    const stateLabel = doc.getElementById("pip-state");
    const messageLabel = doc.getElementById("pip-message");
    if (
      !canvasElement ||
      canvasElement.tagName !== "CANVAS" ||
      !stateLabel ||
      !messageLabel
    ) {
      throw new Error("Could not create the floating Pal window.");
    }
    const canvas = canvasElement as HTMLCanvasElement;
    this.renderer = new PalRenderer(canvas);
    this.stateLabel = stateLabel;
    this.messageLabel = messageLabel;
    this.setState(state, message);
    this.setTheme(theme);
    doc.querySelector(".close")?.addEventListener("click", () => this.close());
  }

  private readonly handleWindowClosed = (): void => {
    if (!this.pipWindow) return;
    this.pipWindow = null;
    this.renderer = null;
    this.stateLabel = null;
    this.messageLabel = null;
    this.onOpenChange(false);
  };
}
