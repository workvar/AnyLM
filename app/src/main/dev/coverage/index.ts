// Test coverage, from the newest report found in the project.
import * as fs from "fs";
import * as path from "path";
import type { DevHandlers } from "../types";
import { readText, toRelative } from "../folder";
import { readCobertura, readIstanbul, readLcov } from "./formats";
import type { Hits } from "./types";

const REPORTS: Array<[string, (text: string) => Hits]> = [
  ["coverage/lcov.info", readLcov],
  ["lcov.info", readLcov],
  ["coverage/coverage-final.json", readIstanbul],
  ["coverage.xml", readCobertura],
  ["coverage/coverage.xml", readCobertura],
];

interface Loaded {
  source: string;
  at: Date;
  hits: Hits;
}

/** Reports name files absolutely, or relative to the project or a source root. */
function toProjectPaths(root: string, hits: Hits): Hits {
  const result: Hits = new Map();
  for (const [file, lines] of hits) {
    const candidates = path.isAbsolute(file) ? [file] : [file, `src/${file}`].map((f) => path.join(root, f));
    const abs = candidates.find((candidate) => fs.existsSync(candidate));
    if (!abs) continue;
    const relative = toRelative(root, abs);
    if (!relative.startsWith("..")) result.set(relative, lines);
  }
  return result;
}

function load(root: string): Loaded | null {
  const found = REPORTS.flatMap(([source, read]) => {
    const abs = path.join(root, source);
    return fs.existsSync(abs) ? [{ source, read, at: fs.statSync(abs).mtime }] : [];
  }).sort((a, b) => b.at.getTime() - a.at.getTime());
  if (!found.length) return null;
  const { source, read, at } = found[0];
  const text = readText(root, source);
  if (text === null) throw new Error(`${source} is too large to read`);
  try {
    return { source, at, hits: toProjectPaths(root, read(text)) };
  } catch {
    throw new Error(`${source} could not be read as a coverage report`);
  }
}

function report(root: string): CoverageReport {
  const loaded = load(root);
  if (!loaded) return { source: null, at: null, files: [] };
  const files = [...loaded.hits].map(([file, lines]) => ({
    path: file,
    covered: [...lines.values()].filter((count) => count > 0).length,
    total: lines.size,
  }));
  const share = (f: { covered: number; total: number }) => (f.total ? f.covered / f.total : 1);
  files.sort((a, b) => share(a) - share(b));
  return { source: loaded.source, at: loaded.at.toISOString(), files };
}

/**
 * Hits for each line of one file, or null when it was not measured. A file
 * that changed after the report has none: its line numbers no longer match.
 */
function forFile(root: string, file: string, lineCount: number): Array<number | null> | null {
  let lines;
  try {
    const loaded = load(root);
    if (loaded && fs.statSync(path.join(root, file)).mtime > loaded.at) return null;
    lines = loaded?.hits.get(file);
  } catch {
    return null; // The Coverage tool explains a broken report.
  }
  if (!lines) return null;
  return Array.from({ length: lineCount }, (_, i) => lines.get(i + 1) ?? null);
}

const handlers: DevHandlers = { "coverage.report": ({ root }) => report(root) };

export { forFile, handlers };
