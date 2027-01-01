// Project-first coding: a coding request with tools on gets a folder to work
// in and current docs before the model starts.
import * as contextRoot from "../context-root";
import { lookupCodingDocs } from "../project-coding/docs";
import { projectFirstPromptBlock } from "../project-coding/prompt";
import * as webSearch from "../tools/web-search";
import * as workspace from "../workspace";
import type { Turn } from "./types";

async function prepareCoding(turn: Turn): Promise<{ blocks: string[]; docsNote: string | null }> {
  const { act, send, signal } = turn;
  const text = turn.lastUser!.content;
  act({ kind: "status", text: "Setting up project" });
  // A project chat, or a picked working folder, already has a place for code.
  if (!contextRoot.get()) {
    const { root } = workspace.ensureAutoProject(text);
    act({ kind: "status", text: `Created project folder: ${root}` });
    send("workspace:changed", { root });
  }
  const blocks: string[] = [];
  let docsNote: string | null = null;
  if (!signal.aborted) {
    act({ kind: "status", text: "Looking up docs" });
    const docs = await lookupCodingDocs({ text, search: (q) => webSearch.search(q) });
    docsNote = docs.note;
    if (docs.block) blocks.push(docs.block);
  }
  blocks.push(projectFirstPromptBlock());
  return { blocks, docsNote };
}

export { prepareCoding };
