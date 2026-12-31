// Documentation installed with a Python package: its description, and the
// signatures and docstrings in its source.
import * as fs from "fs";
import * as path from "path";
import type { DocPart } from "./types";

const MAX_FILES = 80;
const MAX_FILE_BYTES = 1024 * 1024;

function description(metadata: string): string {
  const text = fs.existsSync(metadata) ? fs.readFileSync(metadata, "utf8").replace(/\r\n/g, "\n") : "";
  const end = text.indexOf("\n\n");
  return end < 0 ? "" : text.slice(end).trim();
}

/** Public modules listed in the package's install record. */
function modules(distInfo: string): string[] {
  const record = path.join(distInfo, "RECORD");
  if (!fs.existsSync(record)) return [];
  const site = path.dirname(distInfo);
  return fs
    .readFileSync(record, "utf8")
    .split(/\r?\n/)
    .map((row) => row.split(",")[0])
    .filter((file) => file.endsWith(".py") && !/(^|\/)(tests?|_[^_/][^/]*)(\/|$|\.py)/.test(file))
    .sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b))
    .slice(0, MAX_FILES)
    .map((file) => path.join(site, file));
}

/** Public classes and functions, with the docstring under each. */
function outline(code: string): string {
  const parts: string[] = [];
  const pattern =
    /^( {0,4})((?:async )?def|class) (?!_)(\w+)([^]*?):[ \t]*(?:#[^\n]*)?\n(?:\s*(?:[rRuU]?)("""|''')([^]*?)\5)?/gm;
  for (const match of code.matchAll(pattern)) {
    const [, indent, kind, name, signature, , doc] = match;
    if (signature.length > 2000) continue;
    const text = doc ? doc.replace(/\n[ \t]+/g, "\n").trim() : "";
    parts.push(`${indent}${kind} ${name}${signature.replace(/\s+/g, " ")}${text ? `\n${text}` : ""}`);
  }
  return parts.join("\n\n");
}

function pythonDocs(distInfo: string): DocPart[] {
  const site = path.dirname(distInfo);
  const parts: DocPart[] = [{ section: "description", text: description(path.join(distInfo, "METADATA")) }];
  for (const file of modules(distInfo)) {
    if (!fs.existsSync(file) || fs.statSync(file).size > MAX_FILE_BYTES) continue;
    const section = path.relative(site, file).split(path.sep).join("/");
    parts.push({ section, text: outline(fs.readFileSync(file, "utf8")) });
  }
  return parts.filter((part) => part.text);
}

export { pythonDocs };
