// Finds and changes the version number in the project's manifest.
import * as fs from "fs";
import { readJson, readText, resolveIn } from "../folder";

const PACKAGE = "package.json";

/** Each pattern captures the text before the version, then the version. */
const TOML_FILES: Array<[string, RegExp]> = [
  ["pyproject.toml", /^(version\s*=\s*["'])([^"']+)/m],
  ["Cargo.toml", /^(version\s*=\s*")([^"]+)/m],
];

interface FoundVersion {
  file: string;
  version: string;
}

function findVersion(root: string): FoundVersion | null {
  const version = readJson(root, PACKAGE)?.version;
  if (typeof version === "string") return { file: PACKAGE, version };
  for (const [file, pattern] of TOML_FILES) {
    const match = pattern.exec(readText(root, file) || "");
    if (match) return { file, version: match[2] };
  }
  return null;
}

/** Change only the version's own characters, so the file keeps its layout. */
function withVersion(text: string, version: string): string {
  for (const match of text.matchAll(/("version"\s*:\s*")([^"]*)/g)) {
    const start = match.index + match[1].length;
    const changed = text.slice(0, start) + version + text.slice(start + match[2].length);
    // Skip nested "version" keys that are not the package's own.
    if (JSON.parse(changed).version === version && JSON.parse(text).version === match[2]) return changed;
  }
  throw new Error(`the version in ${PACKAGE} could not be changed`);
}

function writeVersion(root: string, file: string, version: string): void {
  const text = readText(root, file)!;
  const toml = TOML_FILES.find(([name]) => name === file);
  const changed = toml ? text.replace(toml[1], (_w, before) => before + version) : withVersion(text, version);
  fs.writeFileSync(resolveIn(root, file), changed);
}

export { findVersion, writeVersion };
