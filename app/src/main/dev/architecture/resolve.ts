// Matches an import to a file in the project.
import * as path from "path";
import { readText } from "../folder";

const ENDINGS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts", ".vue", ".svelte"];

interface Alias {
  prefix: string;
  target: string;
}

/** Aliases such as "@/" from one tsconfig.json or jsconfig.json. */
function parseAliases(folder: string, text: string): Alias[] {
  try {
    // These files allow comments and trailing commas.
    const json = text
      .replace(/("(?:\\.|[^"\\])*")|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (_w, s) => s ?? "")
      .replace(/,(\s*[}\]])/g, "$1");
    const { baseUrl = ".", paths = {} } = JSON.parse(json).compilerOptions || {};
    return Object.entries<string[]>(paths).map(([from, to]) => ({
      prefix: from.replace(/\*$/, ""),
      target: path.posix.join(folder, baseUrl, String(to[0]).replace(/\*$/, "")),
    }));
  } catch {
    return [];
  }
}

/** Finds the aliases for a file: from the nearest config above it that has any. */
function aliasReader(root: string, files: Set<string>): (file: string) => Alias[] {
  const cache = new Map<string, Alias[]>();
  const forFolder = (folder: string): Alias[] => {
    const known = cache.get(folder);
    if (known) return known;
    let aliases: Alias[] = [];
    for (const name of ["tsconfig.json", "jsconfig.json"]) {
      const config = path.posix.join(folder, name);
      if (!aliases.length && files.has(config)) aliases = parseAliases(folder, readText(root, config) || "");
    }
    if (!aliases.length && folder !== ".") aliases = forFolder(path.posix.dirname(folder));
    cache.set(folder, aliases);
    return aliases;
  };
  return (file) => forFolder(path.posix.dirname(file));
}

function tryJs(files: Set<string>, base: string): string | null {
  const clean = path.posix.normalize(base).replace(/\/$/, "");
  // TypeScript sources import "./a.js" for a.ts.
  const stem = clean.replace(/\.([cm]?)jsx?$/, "");
  const candidates = [
    clean,
    ...ENDINGS.map((e) => clean + e),
    ...ENDINGS.map((e) => stem + e),
    ...ENDINGS.map((e) => `${clean}/index${e}`),
  ];
  return candidates.find((c) => files.has(c)) || null;
}

function resolveJs(files: Set<string>, aliases: Alias[], from: string, spec: string): string | null {
  if (spec.startsWith(".")) return tryJs(files, path.posix.join(path.posix.dirname(from), spec));
  for (const { prefix, target } of aliases) {
    if (!spec.startsWith(prefix)) continue;
    const found = tryJs(files, path.posix.join(target, spec.slice(prefix.length)));
    if (found) return found;
  }
  return null;
}

function resolvePy(files: Set<string>, from: string, spec: string): string | null {
  const dots = /^\.*/.exec(spec)![0].length;
  const parts = spec.slice(dots).split(".").filter(Boolean);
  let bases = ["", "src"];
  if (dots) {
    let dir = path.posix.dirname(from);
    for (let i = 1; i < dots; i++) dir = path.posix.dirname(dir);
    bases = [dir];
  }
  for (const base of bases) {
    // The last part may be a function or class inside the module.
    for (const length of [parts.length, parts.length - 1]) {
      const file = path.posix.join(base, ...parts.slice(0, length));
      for (const candidate of [`${file}.py`, `${file}/__init__.py`]) {
        if (length > 0 && files.has(path.posix.normalize(candidate))) return path.posix.normalize(candidate);
      }
    }
  }
  return null;
}

export { aliasReader, resolveJs, resolvePy };
