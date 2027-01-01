// Reads a file you want to train on: CSV, TSV, Excel, JSON or JSON Lines.
import * as fs from "fs";
import * as path from "path";
import { parseCsv } from "../../extract/csv";
import { readXlsxRows } from "../../extract/xlsx";

const MAX_BYTES = 200 * 1024 * 1024;

interface Table {
  columns: string[];
  rows: string[][];
  /** The original objects, when the file held JSON. */
  objects: Array<Record<string, unknown>> | null;
}

const cell = (value: unknown) => (value == null ? "" : typeof value === "string" ? value : JSON.stringify(value));

function fromObjects(objects: Array<Record<string, unknown>>): Table {
  const columns = [...new Set(objects.slice(0, 500).flatMap((o) => Object.keys(o)))];
  return { columns, rows: objects.map((o) => columns.map((c) => cell(o[c]))), objects };
}

function fromGrid(grid: string[][]): Table {
  const [head = [], ...body] = grid.filter((row) => row.some((c) => c.trim()));
  const columns = head.map((name, i) => name.trim() || `Column ${i + 1}`);
  return { columns, rows: body.map((row) => columns.map((_, i) => row[i] ?? "")), objects: null };
}

function parseJson(text: string): Array<Record<string, unknown>> {
  const trimmed = text.trim();
  if (trimmed.startsWith("[")) return JSON.parse(trimmed);
  return trimmed.split(/\r?\n/).filter((line) => line.trim()).map((line, i) => {
    try {
      return JSON.parse(line);
    } catch {
      throw new Error(`line ${i + 1} is not valid JSON`);
    }
  });
}

async function readTable(file: string): Promise<Table> {
  const stat = fs.statSync(file);
  if (stat.size > MAX_BYTES) throw new Error("the file is larger than 200 MB; split it first");
  const ext = path.extname(file).toLowerCase();
  if (ext === ".xlsx" || ext === ".xlsm") return fromGrid(await readXlsxRows(fs.readFileSync(file)));
  const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  if (ext === ".json" || ext === ".jsonl" || ext === ".ndjson") return fromObjects(parseJson(text));
  if (ext === ".csv" || ext === ".tsv" || ext === ".txt") {
    return fromGrid(ext === ".tsv" ? parseCsv(text, "\t") : parseCsv(text));
  }
  throw new Error("choose a CSV, TSV, Excel, JSON or JSON Lines file");
}

export { readTable };
export type { Table };
