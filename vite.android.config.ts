import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** Static bundle packaged inside the Android app. The TanStack server build stays on :8080 for preview. */
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist/android",
    emptyOutDir: true,
    rollupOptions: {
      input: { index: resolve("capacitor-web/index.html") },
    },
  },
  plugins: [tailwindcss(), react()],
  resolve: { tsconfigPaths: true },
});
