import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: "./",
  build: mode === "desktop" ? {
    outDir: "desktop/app",
    rollupOptions: { input: "desktop.html" },
  } : {},
}));