// The folder the model's file tools and shell operate in ("the context").
//
// Precedence: the active project's own folder, then the user-picked working
// folder. Each chat turn runs inside its own scope, so two chats in different
// projects can work at the same time without moving each other's folder.
import { AsyncLocalStorage } from "async_hooks";
import * as fs from "fs";
import * as path from "path";
import * as workspace from "./workspace";

type RootKind = "project" | "workspace" | "none";

interface Scope {
  root: string | null;
  name: string | null;
}

const scopes = new AsyncLocalStorage<Scope>();

/** Run `fn`, and everything it awaits, with `root` as the context folder. */
function run<T>(root: string | null, name: string | null | undefined, fn: () => T): T {
  return scopes.run({ root: root || null, name: (root && name) || null }, fn);
}

/** Move the current turn to another project's folder (create_project). */
function setProject(root: string | null, name?: string | null): void {
  const scope = scopes.getStore();
  if (!scope) return;
  scope.root = root || null;
  scope.name = (root && name) || null;
}

function projectRoot(): string | null {
  const root = scopes.getStore()?.root;
  return root && fs.existsSync(root) ? root : null;
}

function get(): string | null {
  return projectRoot() || workspace.get();
}

function kind(): RootKind {
  if (projectRoot()) return "project";
  return workspace.get() ? "workspace" : "none";
}

function describe(): { root: string | null; kind: RootKind; name: string | null } {
  return { root: get(), kind: kind(), name: scopes.getStore()?.name || null };
}

// Resolve a model-supplied path so it stays inside the context folder.
// Relative paths resolve against the root; absolute paths must be within it.
function resolveInside(p: string): string {
  const root = get();
  if (!root)
    throw new Error(
      "No folder to work in. Ask the user to open a project or pick a working folder " +
        "with the folder button in the chat bar."
    );
  const abs = path.resolve(root, String(p || "."));
  const rel = path.relative(root, abs);
  if (rel.startsWith("..") || path.isAbsolute(rel))
    throw new Error(`Path is outside the working folder (${root})`);
  return abs;
}

export { run, setProject, get, kind, describe, resolveInside };
