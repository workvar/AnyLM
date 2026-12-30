// Word documents, keeping headings, lists, and table rows readable.
import { decodeXml } from "./xml";

function htmlToText(html: string): string {
  const text = html
    .replace(/<img[^>]*>/g, "")
    .replace(/<h([1-6])[^>]*>/g, (_m, level) => `\n\n${"#".repeat(Number(level))} `)
    .replace(/<li[^>]*>/g, "\n- ")
    // Cells hold paragraphs; keep each table row on one line.
    .replace(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g, (_m, cell: string) =>
      `${cell.replace(/<[^>]+>/g, " ").trim()} | `
    )
    .replace(/<tr[^>]*>/g, "\n")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<\/(p|h[1-6]|table)>/g, "\n\n")
    .replace(/<[^>]+>/g, "");
  return decodeXml(text).replace(/ \| *\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

async function readDocx(bytes: Buffer): Promise<string> {
  const mammoth = require("mammoth") as typeof import("mammoth");
  const { value } = await mammoth.convertToHtml({ buffer: bytes });
  return htmlToText(value);
}

export { readDocx, htmlToText };
