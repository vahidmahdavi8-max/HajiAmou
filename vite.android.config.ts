import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Capacitor serves `webDir` (dist/android/capacitor-web) as the WebView root,
 * so index.html and its assets must live directly inside it and be referenced
 * with relative paths.
 */
export default defineConfig({
  root: resolve("capacitor-web"),
  base: "./",
  build: {
    outDir: resolve("dist/android/capacitor-web"),
    emptyOutDir: true,
    assetsDir: "assets",
  },
  plugins: [tailwindcss(), react()],
  resolve: {
    tsconfigPaths: true,
    alias: [
      {
        find: /^@\/lib\/meridian\/generate$/,
        replacement: resolve("capacitor-web/generate-stub.ts"),
      },
    ],
  },
});
