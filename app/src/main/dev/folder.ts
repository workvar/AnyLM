// Reading the project's folder: listing its files and opening one safely.
import * as fs from "fs";
import * as path from "path";
import { run } from "./run";

const SKIP = new Set([
  "node_modules", ".git", ".venv", "venv", "__pycache__", "dist", "build", "out", "target",
  "coverage", ".next", ".cache", ".anylm",
]);
const MAX_FILES = 10_000;
const MAX_TEXT_BYTES = 2 * 1024 * 1024;

function isInside(root: string, abs: string): boolean {
  const rel = path.relative(root, abs);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

/** Absolute path of a project file. Rejects paths and links that lead outside. */
function resolveIn(root: string, relative: string): string {
  const abs = path.resolve(root, relative);
  if (!isInside(root, abs)) throw new Error("that path is outside the project folder");
  let existing = abs;
  while (!fs.existsSync(existing) && existing !== root) existing = path.dirname(existing);
  if (!isInside(fs.realpathSync(root), fs.realpathSync(existing))) {
    throw new Error("that path is a link to outside the project folder");
  }
  return abs;
}

/** Project paths always use forward slashes, on every system. */
function toRelative(root: string, abs: string): string {
  return path.relative(root, abs).split(path.sep).join("/");
}

function walk(root: string): string[] {
  const found: string[] = [];
  const visit = (dir: string) => {
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (found.length >= MAX_FILES) return;
      if (SKIP.has(entry.name)) continue;
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(abs);
      else if (entry.isFile()) found.push(toRelative(root, abs));
    }
  };
  visit(root);
  return found;
}

/** Files in the project, without ignored ones. Git decides when it can. */
async function listFiles(root: string): Promise<string[]> {
  if (fs.existsSync(path.join(root, ".git"))) {
    const git = await run("git", ["ls-files", "-co", "--exclude-standard", "-z"], root);
    if (git.code === 0) {
      const names = git.stdout.split("\0").filter((name) => name && !name.startsWith(".anylm/"));
      return names.filter((name) => fs.existsSync(path.join(root, name))).slice(0, MAX_FILES).sort();
    }
  }
  return walk(root).sort();
}

/** File contents, or null when it is missing, too large, or not text. */
function readText(root: string, relative: string): string | null {
  try {
    const abs = resolveIn(root, relative);
    const stat = fs.statSync(abs);
    if (!stat.isFile() || stat.size > MAX_TEXT_BYTES) return null;
    const bytes = fs.readFileSync(abs);
    return bytes.subarray(0, 8000).includes(0) ? null : bytes.toString("utf8");
  } catch {
    return null;
  }
}

function readJson(root: string, relative: string): any {
  try {
    return JSON.parse(readText(root, relative) || "null");
  } catch {
    return null;
  }
}

export { isInside, listFiles, readJson, readText, resolveIn, toRelative };
