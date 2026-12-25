import type { Lesson } from "../../api/src/flow";
import type { Worker } from "tesseract.js";
export async function extract(
  file: File,
  status: (s: string) => void,
): Promise<Lesson> {
  if (file.size > 5242880) throw Error("Choose a file up to 5 MB.");
  const parts: Lesson["parts"] = [];
  let worker: Worker | undefined;
  async function recognize(canvas: HTMLCanvasElement, page: number) {
    status(
      "Reading page " + page + " on this device. Scans can take a minute…",
    );
    if (!worker) {
      const { createWorker } = await import("tesseract.js");
      const base = location.origin + "/ocr/";
      worker = await createWorker(["eng", "hin"], 1, {
        workerPath: base + "worker.min.js",
        corePath: base + "tesseract-core-lstm.wasm.js",
        langPath: base,
        workerBlobURL: false,
      });
    }
    const result = await worker.recognize(canvas);
    return result.data.text;
  }
  function add(raw: string, page: number) {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text)
      throw Error(
        "No text found on page " + page + ". Try a clearer, upright image.",
      );
    let source = "";
    const save = () => {
      if (source) parts.push({ page, source, speech: source });
      source = "";
    };
    for (const word of text.split(" ")) {
      if (word.length > 800)
        throw Error(
          "Text on page " + page + " could not be separated. Try another copy.",
        );
      if (
        source.length + word.length >= 800 ||
        (source.length >= 270 && /[.!?।]$/.test(source))
      )
        save();
      source = (source + " " + word).trim();
    }
    save();
    if (parts.length > 60 || new Blob([JSON.stringify(parts)]).size > 100000)
      throw Error("Too much text. Try a shorter notice.");
  }
  const canvas = document.createElement("canvas");
  try {
    if (/image\/(jpeg|png)/.test(file.type)) {
      const img = await createImageBitmap(file);
      const scale = Math.min(2, 2200 / Math.max(img.width, img.height));
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      add(await recognize(canvas, 1), 1);
    } else {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = (
        await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")
      ).default;
      const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() })
        .promise;
      try {
        if (pdf.numPages > 5)
          throw Error("Choose a PDF with up to five pages.");
        for (let page = 1; page <= pdf.numPages; page++) {
          const sheet = await pdf.getPage(page);
          let text = (await sheet.getTextContent()).items
            .map((x) => ("str" in x ? x.str : ""))
            .join(" ");
          if (!text.trim()) {
            const size = sheet.getViewport({ scale: 1 });
            const viewport = sheet.getViewport({
              scale: Math.min(3, 2200 / Math.max(size.width, size.height)),
            });
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await sheet.render({ canvas, viewport }).promise;
            text = await recognize(canvas, page);
          }
          add(text, page);
        }
      } finally {
        await pdf.destroy();
      }
    }
    return { title: file.name.slice(0, 110), language: "en", parts };
  } finally {
    await worker?.terminate();
    canvas.width = canvas.height = 0;
  }
}
