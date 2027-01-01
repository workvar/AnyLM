// Builds the prompt for one turn: system blocks, then the conversation fitted
// to the context window. Also tells the renderer what the model was given.
import * as contextPrompt from "../context-prompt";
import { rulesBlock } from "../dev/edits/rules";
import * as documentIntent from "../documents/intent";
import * as history from "../history";
import { isProjectCodingIntent } from "../project-coding/intent";
import * as skillsRegistry from "../skills/registry";
import { estimateMessages, estimateText } from "../tokens";
import { followUpPromptBlock } from "../tools/follow-up-prompt";
import * as userContext from "../user-context";
import { attachedDocsBlock } from "./attached-docs";
import { gather, type Knowledge } from "./knowledge";
import { prepareCoding } from "./project-coding";
import { resolveTools } from "./tooling";
import type { Prepared, Turn } from "./types";

const DIVIDER = "\n\n---\n\n";
const MODEL_ROLES = new Set(["system", "user", "assistant", "tool"]);

function sendContext(turn: Turn, found: Knowledge, customized: boolean, format: string | null) {
  const event: ChatContextEvent = {
    id: turn.id,
    sources: found.sources,
    attachments: turn.attachments.docs.map((d) => d.name),
    memory: found.memory,
    graph: found.graph,
    general: found.general,
    customized,
    document: format || "",
  };
  turn.send("chat:context", event);
}

/** Tool guidance the single-agent loop and the multi-agent workers both get. */
async function toolGuidance(turn: Turn, format: string | null, coding: boolean) {
  const blocks: string[] = [];
  let docsNote: string | null = null;
  const attached = attachedDocsBlock(turn.attachments.docs, turn.numCtx);
  if (attached) blocks.push(attached);
  // Applies with tools off too: without it the model says "I can't create PDFs".
  if (format) blocks.push(documentIntent.promptBlock(format));
  if (turn.useTools) {
    if (coding) {
      const prepared = await prepareCoding(turn);
      blocks.push(...prepared.blocks);
      docsNote = prepared.docsNote;
    }
    blocks.push(followUpPromptBlock());
    blocks.push(skillsRegistry.instructionsBlock(turn.skillOverrides));
    // After project coding, so a newly created folder is listed.
    blocks.push(contextPrompt.promptBlock());
  }
  return { blocks: blocks.filter(Boolean), docsNote };
}

/** Attach images to the latest user message (vision models). */
function withImages(messages: ChatMessage[], images: string[]): ChatMessage[] {
  if (!images.length) return messages;
  const last = messages.map((m) => m.role).lastIndexOf("user");
  return messages.map((m, i) => (i === last ? { ...m, images } : m));
}

async function fitConversation(turn: Turn, system: string): Promise<ChatMessage[]> {
  const conversation = turn.messages.filter((m) => MODEL_ROLES.has(m.role));
  const { messages } = await history.fit(turn.model, conversation, turn.numCtx, {
    systemTokens: estimateText(system),
    signal: turn.signal,
    onFold: () => turn.act({ kind: "status", text: "Summarizing earlier messages…" }),
  });
  return messages;
}

async function prepare(turn: Turn): Promise<Prepared> {
  const text = turn.lastUser?.content || "";
  const format = text ? documentIntent.detect(text) : null;
  const projectCoding = turn.useTools && !!text && isProjectCodingIntent(text);

  const found = await gather(turn.project, turn.threadId, text);
  const guidance = await toolGuidance(turn, format, projectCoding);
  const rules = turn.project ? rulesBlock(turn.project.id) : "";
  const personal = userContext.promptBlock();
  sendContext(turn, found, !!personal, format);

  const system = [...found.blocks, ...guidance.blocks, rules, personal].filter(Boolean).join(DIVIDER);
  const conversation = await fitConversation(turn, system);
  const full = withImages(conversation, turn.attachments.images);
  if (system) full.unshift({ role: "system", content: system });

  return {
    full,
    toolInstructions: [...guidance.blocks, rules].filter(Boolean).join(DIVIDER),
    ...resolveTools(turn, !!format),
    wantsDocument: !!format,
    explicitFormat: text ? documentIntent.detectExplicit(text) : null,
    projectCoding,
    docsNote: guidance.docsNote,
  };
}

/** Tokens in the prompt as built, for when Ollama reports no count. */
function promptEstimate(prepared: Prepared): number {
  return estimateMessages(prepared.full);
}

export { prepare, promptEstimate };
