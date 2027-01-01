// Reads .xlsx / .xlsm workbooks: every sheet, with its name and cell values.
// Formulas give their last calculated value, which is what Excel shows.
import { tableSection } from "./table";
import type { Section } from "./types";
import { attribute, decodeXml, stripPrefixes } from "./xml";
import { dateStyles, formatDate } from "./xlsx-dates";

type Zip = import("jszip");

interface Workbook {
  strings: string[];
  dates: Set<number>;
  uses1904: boolean;
}

const MAX_COLUMNS = 200;

async function readPart(zip: Zip, name: string): Promise<string> {
  const file = zip.file(name);
  return file ? stripPrefixes(await file.async("string")) : "";
}

/** All text runs in a string item, without phonetic guides. */
function plainText(xml: string): string {
  const runs = xml.replace(/<rPh[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g);
  return [...runs].map((m) => decodeXml(m[1])).join("");
}

function columnIndex(ref: string): number {
  let index = 0;
  for (const letter of ref.replace(/[^A-Z]/gi, "").toUpperCase()) {
    index = index * 26 + letter.charCodeAt(0) - 64;
  }
  return index - 1;
}

function cellValue(tag: string, body: string, book: Workbook): string {
  const type = attribute(tag, "t");
  if (type === "inlineStr") return plainText(body);
  const raw = decodeXml(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body)?.[1] || "");
  if (!raw) return "";
  if (type === "s") return book.strings[Number(raw)] || "";
  if (type === "b") return raw === "1" ? "TRUE" : "FALSE";
  if (type === "str" || type === "e" || type === "d") return raw;
  const value = Number(raw);
  if (book.dates.has(Number(attribute(tag, "s") || 0))) return formatDate(value, book.uses1904);
  // 0.1 + 0.2 is stored as 0.30000000000000004; show what Excel shows.
  return Number.isFinite(value) ? String(Number(value.toPrecision(15))) : raw;
}

function sheetRows(xml: string, book: Workbook): string[][] {
  const rows: string[][] = [];
  for (const [, rowTag, rowBody] of xml.matchAll(/<row(\s[^>]*[^/>]|)>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const m of rowBody.matchAll(/<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attribute(m[1] || "", "r");
      const column = ref ? columnIndex(ref) : cells.length;
      if (column < MAX_COLUMNS) cells[column] = cellValue(m[1] || "", m[2] || "", book);
    }
    const number = Number(attribute(rowTag, "r")) || rows.length + 1;
    // Keep skipped rows, so row numbers match the spreadsheet.
    while (rows.length < number - 1 && number < 1_100_000) rows.push([]);
    rows.push(Array.from(cells, (c) => c || ""));
  }
  return rows;
}

/** Sheet names in tab order, with the file each one is stored in. */
async function sheetFiles(zip: Zip, workbook: string) {
  const targets = new Map<string, string>();
  const rels = await readPart(zip, "xl/_rels/workbook.xml.rels");
  for (const [, tag] of rels.matchAll(/<Relationship\s([^>]*)>/g)) {
    const target = attribute(tag, "Target");
    targets.set(attribute(tag, "Id"), target.startsWith("/") ? target.slice(1) : `xl/${target}`);
  }
  return [...workbook.matchAll(/<sheet\s([^>]*)>/g)].map(([, tag]) => ({
    name: attribute(tag, "name"),
    file: targets.get(attribute(tag, "\\w+:id")) || "",
  }));
}

async function openBook(bytes: Buffer) {
  const JSZip = require("jszip") as typeof import("jszip");
  const zip = await JSZip.loadAsync(bytes);
  const workbook = await readPart(zip, "xl/workbook.xml");
  if (!workbook) throw new Error("this is not a readable Excel workbook");
  const shared = await readPart(zip, "xl/sharedStrings.xml");
  const book: Workbook = {
    strings: [...shared.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => plainText(m[1] || "")),
    dates: dateStyles(await readPart(zip, "xl/styles.xml")),
    uses1904: /date1904\s*=\s*["'](?:1|true)/.test(workbook),
  };
  return { zip, book, sheets: await sheetFiles(zip, workbook) };
}

async function readXlsx(bytes: Buffer): Promise<Section[]> {
  const { zip, book, sheets } = await openBook(bytes);
  const sections: Section[] = [];
  for (const { name, file } of sheets) {
    const section = tableSection(`Sheet "${name}"`, sheetRows(await readPart(zip, file), book));
    if (section) sections.push(section);
  }
  return sections;
}

/** The cells of the first sheet that has any, as rows. */
async function readXlsxRows(bytes: Buffer): Promise<string[][]> {
  const { zip, book, sheets } = await openBook(bytes);
  for (const { file } of sheets) {
    const rows = sheetRows(await readPart(zip, file), book).filter((row) => row.some((cell) => cell.trim()));
    if (rows.length) return rows;
  }
  return [];
}

export { readXlsx, readXlsxRows };
