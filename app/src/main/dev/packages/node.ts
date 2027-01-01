// Packages installed in node_modules.
import * as fs from "fs";
import * as path from "path";
import { readJson } from "../folder";

interface InstalledPackage {
  name: string;
  version: string;
  /** Listed by the project itself, not pulled in by another package. */
  direct: boolean;
  dir: string;
}

function directNames(root: string): string[] {
  const manifest = readJson(root, "package.json") || {};
  return Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
}

function readPackage(dir: string): { name: string; version: string } | null {
  try {
    const { name, version } = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    return name && version ? { name, version } : null;
  } catch {
    return null;
  }
}

/** Every package below a node_modules folder, nested ones included. */
function installedNode(root: string): InstalledPackage[] {
  const direct = new Set(directNames(root));
  const found = new Map<string, InstalledPackage>();
  const visited = new Set<string>();
  const visit = (modules: string, top: boolean) => {
    if (visited.has(modules) || !fs.existsSync(modules)) return;
    visited.add(modules);
    for (const entry of fs.readdirSync(modules)) {
      if (entry === ".pnpm" || entry === ".bun") {
        const store = path.join(modules, entry);
        for (const item of fs.readdirSync(store)) visit(path.join(store, item, "node_modules"), false);
        continue;
      }
      if (entry.startsWith(".")) continue;
      const base = path.join(modules, entry);
      const dirs = entry.startsWith("@") ? fs.readdirSync(base).map((n) => path.join(base, n)) : [base];
      for (const dir of dirs) {
        const info = readPackage(dir);
        if (!info) continue;
        const isDirect = top && direct.has(path.relative(modules, dir).split(path.sep).join("/"));
        const key = `${info.name}@${info.version}`;
        if (isDirect || !found.has(key)) found.set(key, { ...info, direct: isDirect, dir });
        visit(path.join(dir, "node_modules"), false);
      }
    }
  };
  visit(path.join(root, "node_modules"), true);
  return [...found.values()];
}

/** Only the packages the project lists itself. */
function directNode(root: string): InstalledPackage[] {
  return directNames(root).flatMap((name) => {
    const dir = path.join(root, "node_modules", name);
    const info = readPackage(dir);
    return info ? [{ name, version: info.version, direct: true, dir }] : [];
  });
}

export { installedNode, directNode };
export type { InstalledPackage };
