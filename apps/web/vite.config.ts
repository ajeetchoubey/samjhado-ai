import { defineConfig } from "vite";
import { mkdirSync, copyFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
// Serve worker code and both language packs from this origin, even in dev.
const require = createRequire(import.meta.url);
const dir = fileURLToPath(new URL("./.ocr-assets", import.meta.url));
mkdirSync(dir + "/ocr", { recursive: true });
for (const spec of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  ...["eng", "hin"].map(
    (lang) =>
      "@tesseract.js-data/" +
      lang +
      "/4.0.0_best_int/" +
      lang +
      ".traineddata.gz",
  ),
]) {
  copyFileSync(require.resolve(spec), dir + "/ocr/" + spec.split("/").pop());
}
export default defineConfig({
  publicDir: dir,
  server: { proxy: { "/api": "http://127.0.0.1:3000" } },
});
