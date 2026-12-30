// PDF text, page by page. Scanned pages have no text to read.
import type { Section } from "./types";

async function readPdf(bytes: Buffer): Promise<Section[]> {
  const { extractText } = require("unpdf") as typeof import("unpdf");
  const { text } = await extractText(new Uint8Array(bytes), { mergePages: false });
  const pages = text.map((page, i) => ({ label: `Page ${i + 1}`, text: page.trim() }));
  if (!pages.some((p) => p.text)) {
    throw new Error("this PDF has no text in it; it looks scanned, so add its pages as images");
  }
  return pages;
}

export { readPdf };
