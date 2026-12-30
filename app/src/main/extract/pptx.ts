// PowerPoint files: the text of each slide, in order.
import type { Section } from "./types";
import { decodeXml } from "./xml";

function slideNumber(name: string): number {
  return Number(/(\d+)\.xml$/.exec(name)?.[1] || 0);
}

function slideText(xml: string): string {
  return xml
    .split(/<\/a:p>/)
    .map((p) => [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join(""))
    .filter((p) => p.trim())
    .join("\n");
}

async function readPptx(bytes: Buffer): Promise<Section[]> {
  const JSZip = require("jszip") as typeof import("jszip");
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => slideNumber(a) - slideNumber(b));
  return Promise.all(
    names.map(async (name, i) => ({
      label: `Slide ${i + 1}`,
      text: slideText(await zip.files[name].async("string")),
    }))
  );
}

export { readPptx, slideText };
