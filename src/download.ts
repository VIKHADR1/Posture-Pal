import "./style.css";
import "./download.css";
import "./meadow";
import { PalRenderer } from "./ui/pal";

const pal = new PalRenderer(document.querySelector<HTMLCanvasElement>("#pal-canvas")!);
document.querySelector("#pet")!.addEventListener("click", () => pal.pet());
document.querySelector("#guide")!.addEventListener("click", () => document.querySelector("dialog")!.showModal());
const theme = document.querySelector("#theme-toggle")!;
theme.addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  theme.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
});