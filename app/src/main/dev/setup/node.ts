// Checks for JavaScript projects: Node, the package manager, and installs.
import * as fs from "fs";
import * as path from "path";
import { readJson, readText } from "../folder";
import { meets, versionOf } from "./versions";

const LOCKFILES: Array<[string, string]> = [
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["package-lock.json", "npm"],
];

function managerFor(root: string, manifest: any): string {
  const named = String(manifest.packageManager || "").split("@")[0];
  if (["npm", "pnpm", "yarn", "bun"].includes(named)) return named;
  return LOCKFILES.find(([file]) => fs.existsSync(path.join(root, file)))?.[1] || "npm";
}

async function checkNode(root: string, manifest: any): Promise<SetupCheck> {
  const pinned = (readText(root, ".nvmrc") || readText(root, ".node-version") || "").trim();
  const wanted = manifest.engines?.node || (/^v?\d/.test(pinned) ? pinned.replace(/^v/, "") : "");
  const version = await versionOf("node");
  if (!version) {
    return { title: "Node.js", level: "fail", detail: "Not installed, or not on your PATH." };
  }
  if (wanted && !meets(version, wanted)) {
    return { title: "Node.js", level: "fail", detail: `Version ${version}; this project needs ${wanted}.` };
  }
  return { title: "Node.js", level: "ok", detail: `Version ${version}` };
}

function checkInstalled(root: string, manifest: any, manager: string): SetupCheck {
  const title = "Installed packages";
  const fix = `${manager} install`;
  const wanted = Object.entries<string>({ ...manifest.dependencies, ...manifest.devDependencies });
  if (!wanted.length) return { title, level: "ok", detail: "This project has no packages." };
  const missing: string[] = [];
  const wrong: string[] = [];
  for (const [name, range] of wanted) {
    const installed = readJson(root, `node_modules/${name}/package.json`)?.version;
    if (!installed) missing.push(name);
    else if (!meets(installed, range)) wrong.push(`${name} ${installed}, needs ${range}`);
  }
  if (missing.length === wanted.length) {
    return { title, level: "fail", detail: "Nothing is installed yet.", fix };
  }
  if (missing.length) return { title, level: "fail", detail: `Missing: ${missing.join(", ")}`, fix };
  if (wrong.length) return { title, level: "warn", detail: `Wrong version: ${wrong.join("; ")}`, fix };
  return { title, level: "ok", detail: `All installed (${wanted.length}).` };
}

async function checkJavaScript(root: string): Promise<SetupCheck[]> {
  const manifest = readJson(root, "package.json");
  if (!manifest) return [];
  const manager = managerFor(root, manifest);
  const version = await versionOf(manager);
  return [
    await checkNode(root, manifest),
    version
      ? { title: manager, level: "ok", detail: `Version ${version}` }
      : { title: manager, level: "fail", detail: "Not installed, but this project uses it." },
    checkInstalled(root, manifest, manager),
  ];
}

export { checkJavaScript };
