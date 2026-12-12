import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { host: "0.0.0.0", port: 3000 },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        admin: resolve(__dirname, "admin.html"),
        portalEujian: resolve(__dirname, "portal-e-ujian.html"),
        publik: resolve(__dirname, "publik.html"),
        publikUks: resolve(__dirname, "publik-uks.html"),
        publikKantin: resolve(__dirname, "publik-kantin.html"),
        publikPerpustakaan: resolve(__dirname, "publik-perpustakaan.html"),
      },
    },
  },
});
