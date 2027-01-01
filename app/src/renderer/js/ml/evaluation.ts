// How a trained model did against its base model on held-out examples.
import { node } from "../dom.js";
import { table } from "../dev/ui.js";

const pct = (n: number) => (Number.isNaN(n) ? "" : `${Math.round(n * 100)}%`);
const num = (n: number, digits = 3) => (Number.isNaN(n) ? "" : n.toFixed(digits));

function change(before: number, after: number, lowerIsBetter: boolean): string {
  if (Number.isNaN(before) || Number.isNaN(after) || !before) return "";
  const diff = ((after - before) / before) * 100;
  const better = lowerIsBetter ? diff < 0 : diff > 0;
  return `${diff > 0 ? "+" : ""}${diff.toFixed(0)}% ${better ? "(better)" : "(worse)"}`;
}

export function evaluationView(e: MlEvaluation): UiElement {
  const root = node("div", "ml-eval");
  root.append(
    node("h3", "", `Test results, ${e.split} split`),
    table(["", "Base model", "Trained", "Change"], [
      ["Loss", num(e.base.loss), num(e.tuned.loss), change(e.base.loss, e.tuned.loss, true)],
      ["Perplexity", num(e.base.perplexity, 2), num(e.tuned.perplexity, 2), change(e.base.perplexity, e.tuned.perplexity, true)],
      ["Word overlap with the expected reply", pct(e.base.overlap), pct(e.tuned.overlap), change(e.base.overlap, e.tuned.overlap, false)],
    ]),
    node("p", "dev-muted", "Lower loss and perplexity mean the model finds the expected replies more likely. Overlap is a rough F1 of shared words."),
    node("h3", "", "Replies side by side")
  );
  const cut = (s: string) => (s.length > 240 ? `${s.slice(0, 237)}...` : s);
  root.append(table(["Prompt", "Expected", "Base model", "Trained"], e.samples.slice(0, 10).map((s) => [
    cut(s.prompt),
    cut(s.reference),
    s.base ? `${cut(s.base)} (${pct(s.baseOverlap)})` : "",
    `${cut(s.tuned)} (${pct(s.tunedOverlap)})`,
  ])));
  return root;
}
