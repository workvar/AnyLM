// Packages installed in the project's Python virtual environment.
import * as fs from "fs";
import * as path from "path";
import { readText } from "../folder";
import type { InstalledPackage } from "./node";

const VENVS = [".venv", "venv", "env"];

/** PyPI treats case, dots, dashes and underscores in names as the same. */
function normalize(name: string): string {
  return name.toLowerCase().replace(/[-_.]+/g, "-");
}

function venvOf(root: string): string | null {
  return VENVS.find((name) => fs.existsSync(path.join(root, name, "pyvenv.cfg"))) || null;
}

function sitePackages(root: string): string | null {
  const venv = venvOf(root);
  if (!venv) return null;
  if (process.platform === "win32") return path.join(root, venv, "Lib", "site-packages");
  const lib = path.join(root, venv, "lib");
  const version = fs.existsSync(lib) && fs.readdirSync(lib).find((name) => name.startsWith("python"));
  return version ? path.join(lib, version, "site-packages") : null;
}

function nameIn(requirement: string): string | null {
  const match = /^\s*([A-Za-z0-9][\w.-]*)/.exec(requirement);
  return match ? normalize(match[1]) : null;
}

/** Packages the project lists in requirements.txt or pyproject.toml. */
function requirementsOf(root: string): Array<{ name: string }> {
  const lines = (readText(root, "requirements.txt") || "").split(/\r?\n/);
  const project = readText(root, "pyproject.toml") || "";
  const listed = /^dependencies\s*=\s*\[([\s\S]*?)\]\s*$/m.exec(project)?.[1] || "";
  for (const match of listed.matchAll(/["']([^"']+)["']/g)) lines.push(match[1]);
  const names = lines.filter((line) => !/^\s*(#|-|$)/.test(line)).map(nameIn);
  return [...new Set(names.filter(Boolean))].map((name) => ({ name: name! }));
}

function installedPython(root: string): InstalledPackage[] {
  const site = sitePackages(root);
  if (!site || !fs.existsSync(site)) return [];
  const direct = new Set(requirementsOf(root).map((r) => r.name));
  return fs
    .readdirSync(site)
    .filter((entry) => entry.endsWith(".dist-info"))
    .flatMap((entry) => {
      const match = /^(.+)-([^-]+)\.dist-info$/.exec(entry);
      if (!match) return [];
      const name = normalize(match[1]);
      return [{ name, version: match[2], direct: direct.has(name), dir: path.join(site, entry) }];
    });
}

export { installedPython, normalize, requirementsOf, sitePackages, venvOf };
