import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Sengaja terpisah dari vite.config.ts: tes tidak perlu memuat plugin build
// (PWA, pengoptimal gambar, kompresi), dan build tidak perlu tahu soal tes.
export default defineConfig({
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
