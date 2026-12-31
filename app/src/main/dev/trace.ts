// Reads stack traces from common languages and matches them to project files.
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type { DevHandlers } from "./types";
import { isInside, listFiles, toRelative } from "./folder";

/** Each pattern names the groups: file, line, and optionally col and label. */
const PATTERNS: RegExp[] = [
  // Python: File "app/main.py", line 12, in handler
  /^\s*File "(?<file>[^"]+)", line (?<line>\d+)(?:, in (?<label>.+))?/,
  // JavaScript: at name (file:line:col), and at file:line:col
  /^\s*at (?:(?<label>.+?) \()?(?<file>(?:file:\/\/|node:|[A-Za-z]:[\\/])?[^():]+):(?<line>\d+):(?<col>\d+)\)?/,
  // Java and Kotlin: at com.app.Main.run(Main.java:42)
  /^\s*at (?<label>[\w.$<>]+)\((?<file>[\w.-]+\.\w+):(?<line>\d+)\)/,
  // C#: at App.Run() in /src/App.cs:line 7
  /^\s*at (?<label>.+?) in (?<file>.+):line (?<line>\d+)/,
  // Ruby: app.rb:3:in `run'
  /^\s*(?:from )?(?<file>[^\s:]+\.rb):(?<line>\d+):in [`'](?<label>[^']+)'/,
  // Rust: at src/main.rs:4:5, and panicked at src/main.rs:4:5
  /(?:^\s*at|panicked at) (?<file>[^\s:]+\.rs):(?<line>\d+):(?<col>\d+)/,
  // Go, compilers and linters: /src/main.go:10 +0x1d, src/a.ts:3:5
  /^\s*(?<file>(?:[A-Za-z]:)?[^\s:()]+\.\w+):(?<line>\d+)(?::(?<col>\d+))?/,
  // TypeScript: src/a.ts(3,5): error
  /^\s*(?<file>[^\s():]+\.\w+)\((?<line>\d+),(?<col>\d+)\)/,
];

function cleanFile(file: string): string {
  try {
    if (file.startsWith("file://")) return fileURLToPath(file);
  } catch {
    // Not a valid file address; use it as written.
  }
  // Bundlers prefix paths, as in webpack:///./src/a.ts
  return file.replace(/^webpack:\/\/[^/]*\//, "").replace(/\?.*$/, "");
}

/** The project's own file for a frame, matched by path, then by its ending. */
function matchFile(root: string, files: string[], file: string): string | null {
  const abs = path.resolve(root, file);
  if (isInside(root, abs) && fs.existsSync(abs)) {
    const relative = toRelative(root, abs);
    return /(^|\/)(node_modules|site-packages|\.venv|venv)\//.test(relative) ? null : relative;
  }
  if (/node_modules|site-packages|^node:/.test(file)) return null;
  // Built or run elsewhere (a container, CI): the longest matching ending wins.
  const parts = file.replace(/\\/g, "/").split("/").filter((part) => part && part !== ".");
  for (let i = 0; i < parts.length; i++) {
    const ending = parts.slice(i).join("/");
    const matches = files.filter((f) => f === ending || f.endsWith(`/${ending}`));
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) return null; // ambiguous: a wrong jump is worse than none
  }
  return null;
}

function parseLine(row: string) {
  for (const pattern of PATTERNS) {
    const groups = pattern.exec(row)?.groups;
    if (groups) return groups;
  }
  return null;
}

async function parseTrace(root: string, text: string): Promise<TraceResult> {
  const files = await listFiles(root);
  const frames: TraceFrame[] = [];
  const other: string[] = [];
  for (const row of text.split(/\r?\n/)) {
    const groups = parseLine(row);
    if (!groups) {
      // Python repeats source lines, indented, under each frame.
      if (row.trim() && !/^\s{4}/.test(row)) other.push(row.trim());
      continue;
    }
    const file = cleanFile(groups.file);
    frames.push({
      label: groups.label || "",
      file,
      line: Number(groups.line),
      column: groups.col ? Number(groups.col) : null,
      path: matchFile(root, files, file),
    });
  }
  const python = /Traceback \(most recent call last\)/.test(text);
  // Python lists the failing call last; every other language lists it first.
  if (python) frames.reverse();
  const message = python ? other[other.length - 1] : other[0];
  return { message: message || "", frames };
}

const handlers: DevHandlers = {
  "trace.parse": ({ root }, { text }) => parseTrace(root, String(text || "")),
};

export { handlers };
