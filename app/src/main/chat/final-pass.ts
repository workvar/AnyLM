// Tools ran but nothing reached the user (round cap, or an empty final
// message). Spend one more call with the tools removed so the turn ends in an
// answer instead of "(stopped before any reply)".
import { finalAnswerPrompt } from "../final-answer";
import * as ollama from "../ollama";
import { trimToolResults } from "./trim-tools";
import type { Prepared, Turn } from "./types";

async function writeFinalAnswer(
  turn: Turn,
  prepared: Prepared,
  text: string,
  hitRoundCap: boolean
): Promise<string> {
  const { id, model, send, act, signal, tokens } = turn;
  act({ kind: "status", text: "Writing reply…" });
  prepared.full.push({ role: "system", content: finalAnswerPrompt(hitRoundCap) });
  trimToolResults(prepared.full, turn.numCtx);
  try {
    const reply = await ollama.chatStream(
      model,
      prepared.full,
      ({ content }) => {
        if (content && !prepared.projectCoding) send("chat:chunk", { id, text: content });
      },
      null,
      signal
    );
    tokens.prompt += reply.promptTokens || 0;
    tokens.completion += reply.completionTokens || 0;
    const tail = reply.text.trim();
    if (!tail) return text;
    // This streamed on top of whatever the capped round had already shown, so
    // the persisted text must be both, in order.
    const joined = text.trim() ? `${text.trim()}\n\n${tail}` : tail;
    send("chat:replace", { id, text: joined });
    return joined;
  } catch (e) {
    // The turn still has to end with something the user can read.
    const note =
      "I ran out of tool rounds before writing this up. " +
      `The research above is what I gathered. (${(e as Error).message})`;
    send("chat:chunk", { id, text: note });
    return text || note;
  }
}

export { writeFinalAnswer };
