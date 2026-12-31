// Records what the file tools change, so each line can be traced to the AI
// and the request that wrote it. Changes made by shell commands are not seen.
import * as fs from "fs";
import * as contextRoot from "../../context-root";
import * as projects from "../../store";
import { readText, toRelative } from "../folder";
import * as edits from "./store";

const MAX_CHARS = 1_000_000;
const MAX_PROMPT = 500;

interface Author {
  model?: string | null;
  prompt?: string | null;
}

/** The project whose folder the tools are working in right now. */
function activeProject(): { id: string; root: string } | null {
  const root = contextRoot.kind() === "project" ? contextRoot.get() : null;
  if (!root) return null;
  const owner = projects.list().find((p) => projects.get(p.id)?.folderPath === root);
  return owner ? { id: owner.id, root } : null;
}

/** Never let bookkeeping break the change itself. */
function quietly(action: () => void): void {
  try {
    action();
  } catch (e) {
    console.warn(`[edits] not recorded: ${(e as Error).message}`);
  }
}

/** Run a write and record it. Call with the file's absolute path. */
function recordWrite(abs: string, after: string, author: Author, write: () => string): string {
  const project = activeProject();
  const path = project ? toRelative(project.root, abs) : "";
  const existed = fs.existsSync(abs);
  const before = project && existed ? readText(project.root, path) : null;
  const result = write();
  // A file that existed but could not be read as text has no usable "before".
  if (!project || (existed && before === null) || before === after || after.length > MAX_CHARS) {
    return result;
  }
  quietly(() =>
    edits.add(project.id, {
      path,
      before,
      after,
      model: author.model || "",
      prompt: (author.prompt || "").slice(0, MAX_PROMPT),
    })
  );
  return result;
}

function recordMove(from: string, to: string): void {
  const project = activeProject();
  if (!project) return;
  quietly(() =>
    edits.renamePath(project.id, toRelative(project.root, from), toRelative(project.root, to))
  );
}

export { recordWrite, recordMove };
