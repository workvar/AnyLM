// Changes you make yourself in the explorer and the editor.
import { shell } from "electron";
import * as fs from "fs";
import * as path from "path";
import { readText, resolveIn, toRelative } from "../folder";
import * as edits from "../edits/store";

const BAD_NAME = /[<>:"|?*\u0000-\u001f]/;

/** Checks a path typed by hand and returns it in the project's own form. */
function cleanPath(root: string, typed: string): string {
  const name = typed.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (!name) throw new Error("give it a name first");
  if (BAD_NAME.test(name)) throw new Error("that name has characters a file cannot use");
  const relative = toRelative(root, resolveIn(root, name));
  if (!relative) throw new Error("give it a name first");
  if (relative.split("/").includes(".git")) throw new Error("the .git folder cannot be changed from here");
  return relative;
}

/** Save, unless the file is no longer what the editor opened. */
function save(root: string, file: string, text: string, opened: string | null): SaveResult {
  const relative = cleanPath(root, file);
  const abs = resolveIn(root, relative);
  const exists = fs.existsSync(abs);
  if (opened !== null && (!exists || readText(root, relative) !== opened)) return { saved: false };
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text);
  return { saved: true };
}

function create(root: string, typed: string, folder: boolean): string {
  const relative = cleanPath(root, typed);
  const abs = resolveIn(root, relative);
  if (fs.existsSync(abs)) throw new Error(`${relative} already exists`);
  fs.mkdirSync(folder ? abs : path.dirname(abs), { recursive: true });
  if (!folder) fs.writeFileSync(abs, "", { flag: "wx" });
  return relative;
}

function rename(projectId: string, root: string, from: string, typed: string): string {
  const source = cleanPath(root, from);
  const target = cleanPath(root, typed);
  if (source === target) return target;
  const to = resolveIn(root, target);
  // On macOS and Windows, a change of capitals finds the file itself.
  if (fs.existsSync(to) && source.toLowerCase() !== target.toLowerCase()) throw new Error(`${target} already exists`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.renameSync(resolveIn(root, source), to);
  edits.renamePath(projectId, source, target);
  return target;
}

async function trash(root: string, file: string): Promise<boolean> {
  await shell.trashItem(resolveIn(root, cleanPath(root, file)));
  return true;
}

function reveal(root: string, file: string): boolean {
  shell.showItemInFolder(resolveIn(root, file));
  return true;
}

export { save, create, rename, trash, reveal };
