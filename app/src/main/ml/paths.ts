// Where model development keeps its files. Big files (Python, base models,
// weights) live in the app's data folder; datasets and deployment bundles live
// in the project folder, where you can see and commit them.
import { app } from "electron";
import * as fs from "fs";
import * as path from "path";

const root = () => path.join(app.getPath("userData"), "ml");

function dir(...parts: string[]): string {
  const folder = path.join(root(), ...parts);
  fs.mkdirSync(folder, { recursive: true });
  return folder;
}

const paths = {
  bin: () => dir("bin"),
  env: () => path.join(root(), "env"),
  python: () => path.join(root(), "python"),
  cache: () => dir("cache"),
  models: () => dir("models"),
  llama: () => dir("llama.cpp"),
  work: (projectId: string, ...parts: string[]) => dir("work", projectId, ...parts),
  settings: () => path.join(dir(), "settings.json"),
};

/** The Python scripts, outside app.asar so Python can read them. */
function scripts(): string {
  return path.join(app.getAppPath(), "dist", "ml-python").replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
}

/** The environment's Python program. */
function pythonExe(): string {
  return process.platform === "win32"
    ? path.join(paths.env(), "Scripts", "python.exe")
    : path.join(paths.env(), "bin", "python");
}

export { paths, scripts, pythonExe };
