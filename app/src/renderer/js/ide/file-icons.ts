// The small coloured letters beside file names.
import { node } from "../dom.js";

/** Endings, letters, and a colour that reads on light and dark. */
const KINDS: Array<[string, string, string]> = [
  ["ts tsx mts cts", "TS", "#3b82c4"],
  ["js jsx mjs cjs", "JS", "#b8901c"],
  ["json jsonc", "{}", "#b8901c"],
  ["py pyi", "PY", "#4a86b8"],
  ["html htm", "<>", "#d9623b"],
  ["css scss sass less", "#", "#8a63c9"],
  ["md mdx", "M", "#4f8fc0"],
  ["vue svelte", "V", "#3f9d6b"],
  ["sql sqlite sqlite3 db", "DB", "#c06a8c"],
  ["rs", "RS", "#b5714a"],
  ["go", "GO", "#2f9bb3"],
  ["java kt kts", "J", "#c25b4b"],
  ["c h cpp hpp cc cs", "C", "#5d7fc4"],
  ["rb", "RB", "#c2453f"],
  ["php", "P", "#7a78b8"],
  ["swift dart", "S", "#d9623b"],
  ["sh bash zsh ps1", "$", "#5e9c4f"],
  ["yml yaml toml ini env lock", "⚙", "#8a8f98"],
  ["png jpg jpeg gif svg webp ico pdf", "▣", "#9a6fc0"],
];
const BY_ENDING = new Map(KINDS.flatMap(([ends, text, color]) => ends.split(" ").map((e) => [e, { text, color }] as const)));

export function fileIcon(path: string): UiElement {
  const name = path.split("/").pop()!.toLowerCase();
  const kind = name.startsWith(".env") ? BY_ENDING.get("env") : BY_ENDING.get(name.split(".").pop()!);
  const mark = node("span", "file-icon", kind?.text || "≡");
  mark.style.color = kind?.color || "var(--muted)";
  mark.setAttribute("aria-hidden", "true");
  return mark;
}
