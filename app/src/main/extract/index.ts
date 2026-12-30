// Reads a user's file into plain-text sections, whatever its format.
import { parseCsv } from "./csv";
import { readDocx } from "./docx";
import { describeImage } from "./image";
import { readPdf } from "./pdf";
import { readPptx } from "./pptx";
import { tableSection } from "./table";
import { decodeText } from "./text";
import type { ExtractedFile, ExtractOptions, FileKind, Section } from "./types";
import { readXlsx } from "./xlsx";

const MAX_BYTES = 50 * 1024 * 1024;

type Reader = (bytes: Buffer, options: ExtractOptions) => Promise<Section[]>;

const whole = (text: string): Section[] => [{ label: "", text }];

const readTable: Reader = async (bytes) => {
  const section = tableSection("", parseCsv(decodeText(bytes)));
  return section ? [section] : [];
};

const READERS: Record<FileKind, Reader> = {
  text: async (bytes) => whole(decodeText(bytes)),
  table: readTable,
  document: async (bytes) => whole(await readDocx(bytes)),
  slides: readPptx,
  pdf: readPdf,
  image: async (bytes, { model }) => whole(await describeImage(bytes, model)),
};

const KINDS: Record<string, FileKind> = {
  csv: "table",
  tsv: "table",
  xlsx: "table",
  xlsm: "table",
  docx: "document",
  pptx: "slides",
  pdf: "pdf",
  png: "image",
  jpg: "image",
  jpeg: "image",
  // The renderer sends every image as PNG, whatever it was.
  webp: "image",
  gif: "image",
  bmp: "image",
  avif: "image",
};

/** Formats people will try, with what to do instead. */
const UNSUPPORTED: Record<string, string> = {
  xls: "old .xls workbooks are not supported; save it as .xlsx first",
  doc: "old .doc files are not supported; save it as .docx first",
  heic: "HEIC photos are not supported; save it as JPEG first",
  ppt: "old .ppt files are not supported; save it as .pptx first",
};

function extensionOf(name: string): string {
  return /\.([^.]+)$/.exec(name)?.[1].toLowerCase() || "";
}

async function extractFile(
  name: string,
  bytes: Buffer,
  options: ExtractOptions = {}
): Promise<ExtractedFile> {
  const ext = extensionOf(name);
  if (UNSUPPORTED[ext]) throw new Error(UNSUPPORTED[ext]);
  if (bytes.length > MAX_BYTES) throw new Error("the file is larger than 50 MB");
  const kind = KINDS[ext] || "text";
  const read = ext === "xlsx" || ext === "xlsm" ? readXlsx : READERS[kind];
  const sections = (await read(bytes, options)).filter((s) => s.text.trim());
  if (!sections.length) throw new Error("the file is empty");
  return { kind, sections };
}

/** The whole file as one text, for prompts and summaries. */
function joinSections(sections: Section[]): string {
  return sections
    .map((s) => [s.label && `## ${s.label}`, s.header, s.text].filter(Boolean).join("\n"))
    .join("\n\n");
}

export { extractFile, joinSections };
