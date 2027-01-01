// Checks for Python projects: the interpreter, a virtual environment, installs.
import * as fs from "fs";
import * as path from "path";
import { readText } from "../folder";
import { installedPython, requirementsOf, venvOf } from "../packages/python";
import { versionOf, meets } from "./versions";

const PROGRAM = process.platform === "win32" ? "python" : "python3";

async function checkPython(root: string): Promise<SetupCheck[]> {
  const project = readText(root, "pyproject.toml") || "";
  const requirements = requirementsOf(root);
  if (!project && !fs.existsSync(path.join(root, "requirements.txt"))) return [];

  const checks: SetupCheck[] = [];
  const venv = venvOf(root);
  const bin = process.platform === "win32" ? "Scripts/python.exe" : "bin/python";
  const version = await versionOf(venv ? path.join(root, venv, bin) : PROGRAM);
  const wanted = /requires-python\s*=\s*["']([^"']+)["']/.exec(project)?.[1] || "";
  // Python writes ranges with commas, and "~=3.11" for "^3.11".
  const range = wanted.replace(/,/g, " ").replace(/~=\s*/g, "^").replace(/==\s*/g, "");
  if (!version) checks.push({ title: "Python", level: "fail", detail: "Not installed, or not on your PATH." });
  else if (range && !meets(version, range)) {
    checks.push({ title: "Python", level: "fail", detail: `Version ${version}; this project needs ${wanted}.` });
  } else checks.push({ title: "Python", level: "ok", detail: `Version ${version}` });

  checks.push(
    venv
      ? { title: "Virtual environment", level: "ok", detail: venv }
      : {
          title: "Virtual environment",
          level: "warn",
          detail: "None found in this folder.",
          fix: `${PROGRAM} -m venv .venv`,
        }
  );
  if (venv && requirements.length) {
    const installed = new Set(installedPython(root).map((p) => p.name));
    const missing = requirements.filter((r) => !installed.has(r.name)).map((r) => r.name);
    checks.push(
      missing.length
        ? {
            title: "Installed packages",
            level: "fail",
            detail: `Missing: ${missing.join(", ")}`,
            fix: fs.existsSync(path.join(root, "requirements.txt"))
              ? `${venv}/${process.platform === "win32" ? "Scripts" : "bin"}/pip install -r requirements.txt`
              : `${venv}/${process.platform === "win32" ? "Scripts" : "bin"}/pip install -e .`,
          }
        : { title: "Installed packages", level: "ok", detail: `All installed (${requirements.length}).` }
    );
  }
  return checks;
}

export { checkPython };
