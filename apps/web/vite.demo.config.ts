import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
// Intentionally separate from the live app: no OCR assets, API proxy, server code or credentials.
export default defineConfig({
  root: fileURLToPath(new URL("./public-demo", import.meta.url)),
  base: "./",
  publicDir: false,
  envDir: false,
  build: {
    outDir: fileURLToPath(new URL("./demo-dist", import.meta.url)),
    emptyOutDir: true,
  },
});
