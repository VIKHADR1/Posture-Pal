export type PalState = "happy" | "slouching" | "sleepy" | "snoozed";

const CELL = 4;
const COLORS = {
  outline: "#49343b",
  fur: "#d8794d",
  furLight: "#f0a36b",
  furBright: "#ffc27d",
  cream: "#fff0d6",
  shadow: "#a95043",
  scarf: "#438f83",
  scarfLight: "#80c2a8",
  eye: "#302b36",
  blush: "#e98272",
  white: "#fffaf0",
  night: "#5f70a6",
} as const;

export class PalRenderer {
  private readonly context: CanvasRenderingContext2D;
  private state: PalState = "happy";

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not create the Pal canvas.");
    this.context = context;
    this.render();
  }

  setState(state: PalState): void {
    if (this.state === state) return;
    this.state = state;
    this.canvas.setAttribute("aria-label", `${state} pixel-art fox pal`);
    this.render();
  }

  private render(): void {
    const { context } = this;
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.imageSmoothingEnabled = false;

    const pixel = (x: number, y: number, width: number, height: number, color: string) => {
      context.fillStyle = color;
      context.fillRect(x * CELL, y * CELL, width * CELL, height * CELL);
    };

    // Layering stepped blocks keeps the fox silhouette crisp without external sprite assets.
    pixel(2, 20, 8, 7, COLORS.outline);
    pixel(3, 21, 6, 5, COLORS.fur);
    pixel(3, 23, 4, 3, COLORS.cream);
    pixel(7, 24, 4, 2, COLORS.furLight);

    if (this.state === "slouching") {
      pixel(8, 6, 6, 7, COLORS.outline);
      pixel(9, 7, 4, 5, COLORS.fur);
      pixel(18, 7, 6, 7, COLORS.outline);
      pixel(19, 8, 4, 5, COLORS.fur);
    } else {
      pixel(7, 4, 7, 10, COLORS.outline);
      pixel(8, 3, 5, 9, COLORS.fur);
      pixel(9, 4, 3, 6, COLORS.furBright);
      pixel(18, 3, 7, 11, COLORS.outline);
      pixel(19, 4, 5, 8, COLORS.fur);
      pixel(20, 5, 3, 5, COLORS.furBright);
    }

    pixel(6, 10, 20, 16, COLORS.outline);
    pixel(7, 9, 18, 16, COLORS.fur);
    pixel(9, 10, 13, 2, COLORS.furBright);
    pixel(5, 14, 3, 7, COLORS.outline);
    pixel(6, 15, 2, 5, COLORS.furLight);
    pixel(24, 14, 3, 7, COLORS.outline);
    pixel(24, 15, 2, 5, COLORS.furLight);

    pixel(9, 24, 14, 8, COLORS.outline);
    pixel(10, 24, 12, 7, COLORS.fur);
    pixel(12, 26, 8, 4, COLORS.cream);
    pixel(11, 30, 5, 2, COLORS.outline);
    pixel(18, 30, 5, 2, COLORS.outline);
    pixel(12, 30, 3, 1, COLORS.furLight);
    pixel(19, 30, 3, 1, COLORS.furLight);

    pixel(9, 19, 14, 4, COLORS.outline);
    pixel(10, 19, 12, 3, COLORS.scarf);
    pixel(13, 20, 7, 1, COLORS.scarfLight);
    pixel(20, 21, 3, 4, COLORS.outline);
    pixel(21, 22, 2, 3, COLORS.scarf);

    if (this.state === "happy") {
      pixel(9, 14, 5, 5, COLORS.eye);
      pixel(18, 14, 5, 5, COLORS.eye);
      pixel(10, 14, 3, 3, COLORS.white);
      pixel(19, 14, 3, 3, COLORS.white);
      pixel(11, 15, 2, 2, COLORS.eye);
      pixel(20, 15, 2, 2, COLORS.eye);
      pixel(14, 17, 4, 2, COLORS.cream);
      pixel(15, 18, 2, 1, COLORS.eye);
      pixel(7, 19, 3, 1, COLORS.blush);
      pixel(22, 19, 3, 1, COLORS.blush);
    } else if (this.state === "slouching") {
      pixel(9, 15, 5, 2, COLORS.eye);
      pixel(18, 15, 5, 2, COLORS.eye);
      pixel(14, 18, 4, 1, COLORS.cream);
      pixel(15, 19, 2, 1, COLORS.eye);
      pixel(9, 18, 3, 1, COLORS.blush);
      pixel(22, 18, 3, 1, COLORS.blush);
      pixel(11, 24, 3, 2, COLORS.shadow);
      pixel(19, 24, 3, 2, COLORS.shadow);
    } else {
      pixel(9, 16, 5, 1, COLORS.eye);
      pixel(18, 16, 5, 1, COLORS.eye);
      pixel(14, 18, 4, 1, COLORS.cream);
      pixel(15, 19, 2, 1, COLORS.eye);
      if (this.state === "snoozed") {
        pixel(10, 13, 4, 1, COLORS.night);
        pixel(18, 13, 4, 1, COLORS.night);
        pixel(11, 12, 8, 2, COLORS.night);
        pixel(12, 11, 5, 2, COLORS.night);
        pixel(16, 10, 3, 2, COLORS.furBright);
      }
    }
  }
}
