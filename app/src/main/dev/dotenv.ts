// Reads KEY=value files.
import { readText } from "./folder";

function parse(text: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][\w.]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    const quoted = /^(["'])(.*)\1/.exec(match[2]);
    values.set(match[1], quoted ? quoted[2] : match[2].replace(/(^|\s+)#.*$/, ""));
  }
  return values;
}

/** Values from one file, or null when there is no such file. */
function read(root: string, file: string): Map<string, string> | null {
  const text = readText(root, file);
  return text === null ? null : parse(text);
}

export { read };
