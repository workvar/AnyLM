// The coloured icons beside file names, from the Seti icon font.
import { node } from "../dom.js";
import { SETI, SETI_DEFAULT, type SetiRow } from "./seti-map.js";

const byEnding = new Map<string, SetiRow>();
const byName = new Map<string, SetiRow>();
for (const row of SETI) {
  for (const ending of row[0].split(" ")) if (ending) byEnding.set(ending, row);
  for (const name of row[1].split(" ")) if (name) byName.set(name, row);
}

function rowFor(path: string): SetiRow {
  const name = path.split("/").pop()!.toLowerCase();
  if (name.startsWith(".env")) return byEnding.get("env")!;
  return byName.get(name) || byEnding.get(name.split(".").pop()!) || SETI_DEFAULT;
}

export function fileIcon(path: string): UiElement {
  const [, , char, dark, light] = rowFor(path);
  const mark = node("span", "file-icon", char);
  mark.style.setProperty("--on-dark", dark);
  mark.style.setProperty("--on-light", light);
  mark.setAttribute("aria-hidden", "true");
  return mark;
}
