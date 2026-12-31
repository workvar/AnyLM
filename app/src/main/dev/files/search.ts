// Find in files.
import { listFiles, readText } from "../folder";

const MAX_MATCHES = 1000;
const MAX_LINE = 300;
const FILES_PER_BREATH = 50;

function matcher({ query, matchCase, regex }: SearchOptions): RegExp {
  const source = regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  try {
    return new RegExp(source, matchCase ? "" : "i");
  } catch {
    throw new Error("that is not a valid regular expression");
  }
}

function matchesIn(text: string, pattern: RegExp, room: number): SearchMatch[] {
  const found: SearchMatch[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length && found.length < room; i++) {
    const hit = pattern.exec(lines[i]);
    if (!hit) continue;
    // Long lines are cut around the match, so it stays visible.
    const start = Math.max(0, hit.index - 60);
    found.push({
      line: i + 1,
      before: lines[i].slice(start, hit.index).trimStart(),
      match: hit[0].slice(0, MAX_LINE),
      after: lines[i].slice(hit.index + hit[0].length, start + MAX_LINE),
    });
  }
  return found;
}

async function search(root: string, options: SearchOptions): Promise<SearchResult> {
  if (!options.query) return { files: [], matches: 0, truncated: false };
  const pattern = matcher(options);
  const files: SearchResult["files"] = [];
  let matches = 0;
  let read = 0;
  for (const path of await listFiles(root)) {
    // Let the rest of the app work between batches.
    if (++read % FILES_PER_BREATH === 0) await new Promise((resolve) => setImmediate(resolve));
    const text = readText(root, path);
    if (!text) continue;
    const found = matchesIn(text, pattern, MAX_MATCHES - matches);
    if (!found.length) continue;
    files.push({ path, matches: found });
    matches += found.length;
    if (matches >= MAX_MATCHES) return { files, matches, truncated: true };
  }
  return { files, matches, truncated: false };
}

export { search };
