// Turns rows of cells into a section: a heading line, then one line per row.
import type { Section } from "./types";

const SEPARATOR = " | ";

function line(cells: string[], width: number): string {
  const padded = Array.from({ length: width }, (_, i) => cells[i] || "");
  const joined = padded.map((c) => c.replace(/\s+/g, " ").trim()).join(SEPARATOR);
  return joined.replace(/[ |]+$/, ""); // nothing is lost: only empty cells follow
}

/** `rows` keep their position in the sheet, so blank ones must be included. */
function tableSection(label: string, rows: string[][]): Section | null {
  const filled = rows
    .map((cells, index) => ({ cells, row: index + 1 }))
    .filter(({ cells }) => cells.some((c) => c && c.trim()));
  if (!filled.length) return null;
  const width = Math.max(...filled.map(({ cells }) => cells.length));
  const [head, ...body] = filled;
  // A single row has no headings to repeat, so it is the content.
  if (!body.length) return { label, text: line(head.cells, width) };
  return {
    label,
    header: line(head.cells, width),
    text: body.map(({ cells }) => line(cells, width)).join("\n"),
    rowNumbers: body.map(({ row }) => row),
  };
}

export { tableSection };
