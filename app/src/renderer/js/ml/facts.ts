// A two-column table of labels and values, without a heading row.
import { node } from "../dom.js";

export function facts(rows: Array<[string, string | UiElement]>): UiElement {
  const t = node("table", "dev-table ml-facts");
  const body = node("tbody");
  for (const [label, value] of rows) {
    const tr = node("tr");
    const th = node("th", "", label);
    th.setAttribute("scope", "row");
    const td = node("td");
    td.append(value);
    tr.append(th, td);
    body.appendChild(tr);
  }
  t.appendChild(body);
  return t;
}
