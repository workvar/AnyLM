// Documentation an npm package installs with itself: its README, guides, and
// type declarations. Nothing is downloaded.
import * as fs from "fs";
import * as path from "path";
import type { DocPart } from "./types";

const MAX_GUIDES = 60;
const MAX_TYPE_FILES = 60;
const MAX_FILE_BYTES = 1024 * 1024;
const SKIP_GUIDE = /(changelog|contributing|license|code_of_conduct|security|node_modules)/i;

function read(file: string): string {
  try {
    const stat = fs.statSync(file);
    return stat.isFile() && stat.size <= MAX_FILE_BYTES ? fs.readFileSync(file, "utf8") : "";
  } catch {
    return "";
  }
}

function guides(dir: string): string[] {
  const found: string[] = [];
  const visit = (folder: string, depth: number) => {
    if (depth > 4 || found.length >= MAX_GUIDES || !fs.existsSync(folder)) return;
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const abs = path.join(folder, entry.name);
      if (SKIP_GUIDE.test(entry.name)) continue;
      if (entry.isDirectory()) visit(abs, depth + 1);
      else if (/\.mdx?$/i.test(entry.name) && found.length < MAX_GUIDES) found.push(abs);
    }
  };
  const top = fs.readdirSync(dir).filter((name) => /\.mdx?$/i.test(name) && !SKIP_GUIDE.test(name));
  // README first: it matters most if the package reaches its size limit.
  top.sort((a, b) => Number(/^readme/i.test(b)) - Number(/^readme/i.test(a)));
  found.push(...top.map((name) => path.join(dir, name)));
  for (const folder of ["docs", "doc", "documentation"]) visit(path.join(dir, folder), 0);
  return found;
}

/** The first declaration file named anywhere in an "exports" entry. */
function typesIn(entry: any): string {
  if (typeof entry === "string") return /\.d\.[cm]?ts$/.test(entry) ? entry : "";
  if (!entry || typeof entry !== "object") return "";
  return typesIn(entry.types) || Object.values(entry).map(typesIn).find(Boolean) || "";
}

function entryTypes(dir: string): string | null {
  const manifest = JSON.parse(read(path.join(dir, "package.json")) || "{}");
  const main = String(manifest.main || "index.js").replace(/\.[cm]?js$/, ".d.ts");
  const named = [manifest.types, manifest.typings, typesIn(manifest.exports?.["."] ?? manifest.exports), main, "index.d.ts"];
  const files = named.filter(Boolean).map((file) => path.join(dir, file));
  return files.find((file) => fs.existsSync(file) && fs.statSync(file).isFile()) || null;
}

function resolveTypes(from: string, spec: string): string | null {
  const base = path.resolve(path.dirname(from), spec);
  const stem = base.replace(/\.([cm]?)js$/, "");
  const candidates = [base, `${stem}.d.ts`, `${stem}.d.mts`, `${stem}.d.cts`, path.join(base, "index.d.ts")];
  return candidates.find((f) => /\.d\.[cm]?ts$/.test(f) && fs.existsSync(f)) || null;
}

/** The entry declarations and the files they re-export, nearest first. */
function typeFiles(dir: string): string[] {
  const entry = entryTypes(dir);
  const found = entry ? [entry] : [];
  for (let i = 0; i < found.length && found.length < MAX_TYPE_FILES; i++) {
    for (const match of read(found[i]).matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)) {
      const next = resolveTypes(found[i], match[1]);
      if (next && !found.includes(next)) found.push(next);
    }
  }
  return found.slice(0, MAX_TYPE_FILES);
}

function typesPackage(dir: string, name: string): string | null {
  const modules = dir.slice(0, dir.length - name.length);
  const typed = path.join(modules, "@types", name.replace(/^@/, "").replace("/", "__"));
  return fs.existsSync(typed) ? typed : null;
}

function nodeDocs(dir: string, name: string): DocPart[] {
  const label = (file: string) => path.relative(dir, file).split(path.sep).join("/");
  let types = typeFiles(dir);
  if (!types.length) {
    const typed = typesPackage(dir, name);
    if (typed) types = typeFiles(typed);
  }
  return [...guides(dir), ...types]
    .map((file) => ({ section: label(file).replace(/^(\.\.\/)+/, ""), text: read(file) }))
    .filter((part) => part.text.trim());
}

export { nodeDocs };
