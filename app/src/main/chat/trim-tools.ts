// Keeps a long tool loop inside the context window.
//
// Every tool result stays in the message list, and a few file reads or build
// logs can push the user's own request out of the window. Once the list grows
// past its share, the oldest results are shortened in place; the newest stay
// whole because the model is still working from them.
import { estimateMessages } from "../tokens";

const MAX_SHARE = 0.7;
const KEEP_WHOLE = 2;
const SHORT_CHARS = 400;
const NOTE = "\n…(older result shortened to save space; run the tool again if you need it)";

function trimToolResults(messages: ChatMessage[], numCtx: number): void {
  const budget = Math.floor(numCtx * MAX_SHARE);
  if (estimateMessages(messages) <= budget) return;
  const results = messages
    .map((m, index) => ({ m, index }))
    .filter(({ m }) => m.role === "tool" && (m.content || "").length > SHORT_CHARS + NOTE.length);
  for (const { m, index } of results.slice(0, -KEEP_WHOLE)) {
    messages[index] = { ...m, content: m.content.slice(0, SHORT_CHARS) + NOTE };
    if (estimateMessages(messages) <= budget) return;
  }
}

export { trimToolResults };
