// Splits an extracted file into the pieces that are embedded and searched.
// Each piece remembers where it came from, so a reply can name the page,
// slide, or sheet rows it relied on.
import type { Section } from "../extract/types";
import { chunkText } from "../rag";

const TABLE_CHUNK_CHARS = 1200;
// A row longer than this is split, or the embedding model would cut it off.
const LONG_ROW_CHARS = 3000;

interface Chunk {
  text: string;
  section: string;
}

function rowsLabel(label: string, first: number, last: number): string {
  const rows = first === last ? `row ${first}` : `rows ${first} to ${last}`;
  return label ? `${label}, ${rows}` : rows;
}

/** Groups of whole rows, each repeating the headings so values keep meaning. */
function tableChunks({ label, header, text, rowNumbers }: Section): Chunk[] {
  const chunks: Chunk[] = [];
  const rows = text.split("\n");
  const numberOf = (i: number) => rowNumbers?.[i] ?? i + 1;
  const add = (lines: string[], first: number, last: number) =>
    chunks.push({
      text: [`Columns: ${header}`, ...lines].join("\n"),
      section: rowsLabel(label, numberOf(first), numberOf(last)),
    });
  let start = 0;
  let size = 0;
  const flush = (end: number) => {
    if (end <= start) return;
    add(rows.slice(start, end), start, end - 1);
    start = end;
    size = 0;
  };
  rows.forEach((row, i) => {
    if (row.length > LONG_ROW_CHARS) {
      flush(i);
      for (const piece of chunkText(row)) add([piece], i, i);
      start = i + 1;
      return;
    }
    if (size && size + row.length > TABLE_CHUNK_CHARS) flush(i);
    size += row.length + 1;
  });
  flush(rows.length);
  return chunks;
}

function chunkSections(sections: Section[]): Chunk[] {
  return sections.flatMap((section) =>
    section.header
      ? tableChunks(section)
      : chunkText(section.text).map((text) => ({ text, section: section.label }))
  );
}

export { chunkSections };
export type { Chunk };
