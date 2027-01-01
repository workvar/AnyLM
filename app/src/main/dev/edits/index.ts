// The AI edits list: what changed, what happened to it since, and undo.
import { shell } from "electron";
import * as fs from "fs";
import type { DevContext, DevHandlers } from "../types";
import { readText, resolveIn } from "../folder";
import { suggestRule } from "./learn";
import { diffLines, linesOf, type DiffOp } from "./line-diff";
import * as edits from "./store";

const MAX_LISTED = 200;
const CONTEXT_LINES = 3;

/** What has become of an edit, judged from the file as it is now. */
function statusOf(edit: edits.EditRecord, isNewest: boolean, current: string | null): EditStatus {
  if (edit.status !== "open") return edit.status;
  if (!isNewest) return "replaced";
  if (current === null) return "gone";
  if (current === edit.after) return "open";
  const added = new Set(
    diffLines(linesOf(edit.before), linesOf(edit.after))
      .filter((op) => op.type === "add")
      .map((op) => op.after)
  );
  const touched = diffLines(linesOf(edit.after), linesOf(current)).some(
    (op) => op.type === "del" && added.has(op.before)
  );
  return touched ? "rewritten" : "open";
}

function list({ project, root }: DevContext): AiEdit[] {
  const newest = new Set<string>();
  return edits.recent(project.id, MAX_LISTED).map((edit) => {
    const isNewest = !newest.has(edit.path);
    newest.add(edit.path);
    const ops = diffLines(linesOf(edit.before), linesOf(edit.after));
    return {
      id: edit.id,
      path: edit.path,
      model: edit.model,
      prompt: edit.prompt,
      createdAt: edit.created_at,
      added: ops.filter((op) => op.type === "add").length,
      removed: ops.filter((op) => op.type === "del").length,
      status: statusOf(edit, isNewest, readText(root, edit.path)),
      learned: !!edit.learned,
    };
  });
}

/** Changed lines with a little context; the rest is folded into gaps. */
function withContext(ops: DiffOp[]): DiffLine[] {
  const keep = new Set<number>();
  ops.forEach((op, i) => {
    if (op.type === "same") return;
    for (let j = i - CONTEXT_LINES; j <= i + CONTEXT_LINES; j++) keep.add(j);
  });
  const lines: DiffLine[] = [];
  ops.forEach((op, i) => {
    if (keep.has(i)) {
      const number = (index: number | null) => (index === null ? null : index + 1);
      lines.push({ ...op, before: number(op.before), after: number(op.after) });
    } else if (lines.length && lines[lines.length - 1].type !== "gap") {
      lines.push({ type: "gap", text: "", before: null, after: null });
    }
  });
  return lines;
}

async function reject({ project, root }: DevContext, id: string): Promise<boolean> {
  const edit = edits.get(project.id, id);
  if (edit.status === "rejected") throw new Error("this edit was already undone");
  if (readText(root, edit.path) !== edit.after) {
    throw new Error("the file has changed since this edit, so it cannot be undone automatically");
  }
  const abs = resolveIn(root, edit.path);
  if (edit.before === null) await shell.trashItem(abs);
  else fs.writeFileSync(abs, edit.before);
  edits.setStatus(id, "rejected");
  return true;
}

const handlers: DevHandlers = {
  "edits.list": list,
  "edits.diff": ({ project }, { id }) => {
    const edit = edits.get(project.id, id);
    return withContext(diffLines(linesOf(edit.before), linesOf(edit.after)));
  },
  "edits.keep": ({ project }, { id }) => {
    edits.setStatus(edits.get(project.id, id).id, "kept");
    return true;
  },
  "edits.reject": (context, { id }) => reject(context, id),
  "edits.learn": (context, { id, reason }) => suggestRule(context, id, String(reason || "")),
};

export { handlers };
