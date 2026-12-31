// Turns a rejected or rewritten edit into a suggested project rule.
import * as ollama from "../../ollama";
import type { DevContext } from "../types";
import { readText } from "../folder";
import * as items from "../items";
import { diffLines, linesOf } from "./line-diff";
import * as edits from "./store";

const MAX_DIFF_CHARS = 6000;
const SCHEMA = {
  type: "object",
  properties: { rule: { type: "string" } },
  required: ["rule"],
};

function changedLines(before: string | null, after: string | null): string {
  return diffLines(linesOf(before), linesOf(after))
    .filter((op) => op.type !== "same")
    .map((op) => (op.type === "add" ? "+ " : "- ") + op.text)
    .join("\n")
    .slice(0, MAX_DIFF_CHARS);
}

function promptFor(edit: edits.EditRecord, current: string | null, reason: string): string {
  const rejected = edit.status === "rejected";
  const correction = rejected
    ? "The developer rejected this change and undid it."
    : `The developer then rewrote it like this:\n${changedLines(edit.after, current)}`;
  return [
    "An AI changed a file in a software project, and the developer corrected it.",
    `Request: ${edit.prompt || "(unknown)"}`,
    `File: ${edit.path}`,
    `The AI's change:\n${changedLines(edit.before, edit.after)}`,
    correction,
    reason ? `The developer's reason: ${reason}` : "",
    "Write one short, general rule that would have prevented the mistake in this project. " +
      "State what to do, not what happened. Do not mention this file unless the rule is only about it.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

async function suggestRule({ project, root }: DevContext, id: string, reason: string) {
  const edit = edits.get(project.id, id);
  if (!project.model) throw new Error("choose a model for this project first");
  const prompt = promptFor(edit, readText(root, edit.path), reason);
  const reply = await ollama.generate(project.model, prompt, { format: SCHEMA });
  let text = "";
  try {
    text = String(JSON.parse(reply).rule || "").trim();
  } catch {
    // Handled below: an unreadable reply is the same as an empty one.
  }
  if (!text) throw new Error(`${project.model} did not suggest a rule; you can write one by hand`);
  edits.setLearned(id);
  const how = edit.status === "rejected" ? "a rejected edit" : "your rewrite";
  const rule: ProjectRule = { text, status: "suggested", source: `${how} to ${edit.path}` };
  return items.save(project.id, "rule", rule);
}

export { suggestRule };
