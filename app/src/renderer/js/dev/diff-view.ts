// Shows the changed lines of an edit.
import { node } from "../dom.js";

export function diffView(lines: DiffLine[]): UiElement {
  const view = node("div", "dev-code dev-diff");
  for (const line of lines) {
    if (line.type === "gap") {
      view.appendChild(node("div", "dev-gap", "⋯"));
      continue;
    }
    const r = node("div", `dev-line ${line.type}`);
    const sign = line.type === "add" ? "+" : line.type === "del" ? "-" : " ";
    r.append(
      node("span", "dev-number", String(line.after ?? line.before ?? "")),
      node("span", "dev-sign", sign),
      node("span", "dev-text", line.text || " ")
    );
    view.appendChild(r);
  }
  return view;
}
