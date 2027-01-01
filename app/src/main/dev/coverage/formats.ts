// Readers for the coverage reports common test runners write.
import { attribute } from "../../extract/xml";
import type { Hits, LineHits } from "./types";

/** lcov.info: Vitest, Jest, c8, bun, and many others. */
function readLcov(text: string): Hits {
  const hits: Hits = new Map();
  let lines: LineHits | null = null;
  for (const row of text.split(/\r?\n/)) {
    if (row.startsWith("SF:")) {
      const file = row.slice(3).trim();
      lines = hits.get(file) || new Map();
      hits.set(file, lines);
    } else if (row.startsWith("DA:") && lines) {
      const [line, count] = row.slice(3).split(",").map(Number);
      lines.set(line, (lines.get(line) || 0) + count);
    }
  }
  return hits;
}

/** coverage-final.json: Istanbul. */
function readIstanbul(text: string): Hits {
  const hits: Hits = new Map();
  for (const [file, data] of Object.entries<any>(JSON.parse(text))) {
    const lines: LineHits = new Map();
    for (const [id, place] of Object.entries<any>(data.statementMap || {})) {
      const line = place.start.line;
      lines.set(line, Math.max(lines.get(line) || 0, data.s[id] || 0));
    }
    hits.set(data.path || file, lines);
  }
  return hits;
}

/** coverage.xml: Cobertura, written by coverage.py and pytest-cov. */
function readCobertura(text: string): Hits {
  const hits: Hits = new Map();
  for (const match of text.matchAll(/<class\s([^>]*)>([\s\S]*?)<\/class>/g)) {
    const file = attribute(match[1], "filename");
    const lines: LineHits = hits.get(file) || new Map();
    for (const line of match[2].matchAll(/<line\s([^>]*?)\/?>/g)) {
      lines.set(Number(attribute(line[1], "number")), Number(attribute(line[1], "hits")));
    }
    hits.set(file, lines);
  }
  return hits;
}

export { readLcov, readIstanbul, readCobertura };
