import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * The HTML entry lives under capacitor-web/, so keep every emitted JS/CSS
 * asset under that same directory. Capacitor packages capacitor-web as the
 * WebView document root.
 */
export default defineConfig({
  base: "../",
  build: {
    outDir: "dist/android",
    emptyOutDir: true,
    assetsDir: "capacitor-web/assets",
    rollupOptions: {
      input: { index: resolve("capacitor-web/index.html") },
    },
  },
  plugins: [tailwindcss(), react()],
  resolve: { tsconfigPaths: true },
});
