// Documents attached to the conversation, as one prompt block.
//
// A spreadsheet or a long PDF can be far larger than the context window, so
// the attachments share a fixed part of it and say when they were cut.
const MAX_SHARE = 0.4;
const CHARS_PER_TOKEN = 4;

function clip(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const note =
    `\n…(only the first ${limit} of ${text.length} characters fit; add this file to the ` +
    "project's context to search all of it)";
  return text.slice(0, limit) + note;
}

function attachedDocsBlock(docs: Array<{ name: string; text: string }>, numCtx: number): string {
  if (!docs.length) return "";
  let left = Math.floor(numCtx * MAX_SHARE) * CHARS_PER_TOKEN;
  const smallestFirst = docs.map((d, i) => ({ d, i })).sort((a, b) => a.d.text.length - b.d.text.length);
  const shown: string[] = [];
  smallestFirst.forEach(({ d, i }, position) => {
    const text = clip(d.text, Math.floor(left / (docs.length - position)));
    left = Math.max(0, left - text.length);
    shown[i] = `Attached document "${d.name}":\n${text}`;
  });
  return shown.join("\n\n");
}

export { attachedDocsBlock };
