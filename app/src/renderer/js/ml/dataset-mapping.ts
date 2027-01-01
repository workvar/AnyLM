// Shows the first rows of a file and which columns become prompt and reply.
import { node } from "../dom.js";
import { field, row, select, table } from "../dev/ui.js";

const FORMATS: Array<[DatasetFormat, string]> = [
  ["instruction", "Prompt and reply columns"],
  ["chat", "Chat messages"],
  ["text", "Plain text, for continued pretraining"],
];

export function columnMapping() {
  const root = node("div");
  let preview: DatasetPreview | null = null;
  let controls: { format: UiElement; prompt: UiElement; completion: UiElement; system: UiElement; text: UiElement } | null = null;

  const show = (p: DatasetPreview) => {
    preview = p;
    const columns: Array<[string, string]> = p.columns.map((c) => [c, c]);
    const optional: Array<[string, string]> = [["", "None"], ...columns];
    const format = select("Format", FORMATS, p.ready || p.guess.format);
    const prompt = select("Prompt column", columns, p.guess.prompt);
    const completion = select("Reply column", columns, p.guess.completion);
    const system = select("System column", optional, p.guess.system || "");
    const text = select("Text column", columns, p.guess.text);
    controls = { format, prompt, completion, system, text };
    const place = node("div");
    const paint = () => {
      const f = format.value as DatasetFormat;
      if (p.ready === f) place.replaceChildren(node("p", "dev-muted", "The rows are already in this shape."));
      else if (f === "instruction") place.replaceChildren(row(field("Prompt", prompt), field("Reply", completion), field("System prompt", system)));
      else if (f === "text") place.replaceChildren(row(field("Text", text)));
      else place.replaceChildren(node("p", "dev-muted", "Chat rows need a messages list of role and content."));
    };
    format.onchange = paint;
    paint();
    const cut = (s: string) => (s.length > 120 ? `${s.slice(0, 117)}...` : s);
    root.replaceChildren(
      node("h3", "", `Preview: ${p.total.toLocaleString()} rows`),
      table(p.columns, p.rows.slice(0, 5).map((r) => r.map(cut))),
      field("Format", format),
      place
    );
  };

  const value = (): DatasetMapping => {
    if (!preview || !controls) throw new Error("choose a file first");
    const format = controls.format.value as DatasetFormat;
    if (format === "text") return { format, text: controls.text.value };
    if (format === "chat") return { format };
    return { format, prompt: controls.prompt.value, completion: controls.completion.value, system: controls.system.value || undefined };
  };
  return { root, show, value };
}
