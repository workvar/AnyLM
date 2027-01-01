// Shows which letters of a result match what was typed.
import { node } from "../dom.js";

function matched(text: string, wanted: string): Set<number> {
  const hay = text.toLowerCase();
  const whole = wanted ? hay.lastIndexOf(wanted) : -1;
  if (whole >= 0) return new Set([...wanted].map((_, i) => whole + i));
  const found = new Set<number>();
  let at = -1;
  for (const letter of wanted) {
    at = hay.indexOf(letter, at + 1);
    if (at < 0) return new Set(); // the match runs through the folder names
    found.add(at);
  }
  return found;
}

export function highlighted(className: string, text: string, wanted: string): UiElement {
  const hits = matched(text, wanted);
  const label = node("span", className);
  let run = "";
  let bold = false;
  const flush = () => {
    if (run) label.append(bold ? node("b", "", run) : run);
    run = "";
  };
  [...text].forEach((letter, i) => {
    if (hits.has(i) !== bold) flush();
    bold = hits.has(i);
    run += letter;
  });
  flush();
  return label;
}
