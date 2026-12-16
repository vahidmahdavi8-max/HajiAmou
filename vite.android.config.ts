import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Build capacitor-web as the Vite root so index.html and every generated
 * asset land directly inside Capacitor's webDir. This avoids broken
 * ../capacitor-web/... URLs inside the Android WebView.
 */
export default defineConfig({
  root: resolve("capacitor-web"),
  base: "./",
  build: {
    outDir: resolve("dist/android"),
    emptyOutDir: true,
    assetsDir: "assets",
    rollupOptions: {
      input: resolve("capacitor-web/index.html"),
    },
  },
  plugins: [tailwindcss(), react()],
  resolve: { tsconfigPaths: true },
});
