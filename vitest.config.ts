import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

const mediapipeVersion = JSON.parse(
  readFileSync(new URL("./node_modules/@mediapipe/tasks-vision/package.json", import.meta.url), "utf8"),
).version;

// Sengaja terpisah dari vite.config.ts: tes tidak perlu memuat plugin build
// (PWA, pengoptimal gambar, kompresi), dan build tidak perlu tahu soal tes.
export default defineConfig({
  // Sama dengan vite.config.ts: versi MediaPipe yang terpasang, untuk jalur WASM.
  define: { __MEDIAPIPE_VERSION__: JSON.stringify(mediapipeVersion) },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // Yang diuji adalah logika murni (tanggal, jadwal, penyaringan data), tanpa DOM.
    // Tes komponen perlu `environment: "jsdom"` dan paket jsdom.
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
