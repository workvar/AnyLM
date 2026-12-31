// The box at the top: type to find a file, or ">" for commands.
import { el, node } from "../dom.js";
import { state } from "../state.js";
import { commands } from "./commands.js";
import { showFile } from "./editor-area.js";
import { projectFiles, refreshExplorer } from "./explorer.js";
import { fileIcon } from "./file-icons.js";
import { highlighted } from "./highlight.js";

interface Choice {
  label: string;
  detail: string;
  /** Shortcut, such as "Ctrl+Shift+F". */
  keys?: string;
  icon?: UiElement;
  run(): unknown;
}

const MAX_SHOWN = 60;
let choices: Choice[] = [];
let selected = 0;
let typed = "";
let returnTo: HTMLElement | null = null;

/** Letters must appear in order; closer together and later in the path is better. */
function score(text: string, wanted: string): number | null {
  const hay = text.toLowerCase();
  const whole = hay.lastIndexOf(wanted);
  if (whole >= 0) return hay.length - whole - wanted.length - (hay[whole - 1] === "/" || whole === 0 ? 1000 : 500);
  let at = -1;
  let gaps = 0;
  for (const letter of wanted) {
    const next = hay.indexOf(letter, at + 1);
    if (next < 0) return null;
    gaps += next - at - 1;
    at = next;
  }
  return gaps + hay.length;
}

function best<T>(items: T[], text: (item: T) => string, wanted: string): T[] {
  if (!wanted) return items.slice(0, MAX_SHOWN);
  return items
    .map((item) => ({ item, points: score(text(item), wanted) }))
    .filter((x): x is { item: T; points: number } => x.points !== null)
    .sort((a, b) => a.points - b.points)
    .slice(0, MAX_SHOWN)
    .map((x) => x.item);
}

function find(typed: string): Choice[] {
  if (typed.startsWith(">")) {
    const wanted = typed.slice(1).trim().toLowerCase();
    return best(commands(), (c) => c.label, wanted).map((c) => ({ label: c.label, detail: "", keys: c.keys, run: c.run }));
  }
  // "app.ts:20" goes to line 20.
  const [, name, line] = /^(.*?)(?::(\d+))?$/.exec(typed.trim())!;
  return best(projectFiles(), (path) => path, name.toLowerCase().replace(/\s+/g, "")).map((path) => ({
    label: path.split("/").pop()!,
    detail: path.split("/").slice(0, -1).join("/"),
    icon: fileIcon(path),
    run: () => showFile(path, line ? Number(line) : undefined),
  }));
}

function keyCaps(keys: string): UiElement {
  const caps = node("span", "palette-keys");
  const parts = keys.includes("+") ? keys.split("+") : [...keys];
  caps.append(...parts.map((key) => node("kbd", "", key)));
  return caps;
}

function paint(): void {
  const list = el("palette-list");
  list.replaceChildren(
    ...choices.map((choice, i) => {
      const item = node("li", i === selected ? "active" : "");
      item.id = `palette-${i}`;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(i === selected));
      if (choice.icon) item.append(choice.icon);
      item.append(highlighted("palette-label", choice.label, typed), node("span", "palette-detail", choice.detail));
      if (choice.keys) item.append(keyCaps(choice.keys));
      item.onmousedown = (e) => {
        e.preventDefault();
        accept(i);
      };
      return item;
    })
  );
  if (!choices.length) {
    const typing = el("palette-input").value.startsWith(">");
    const text = typing || state.viewProject ? "Nothing matches." : "Open a project to find files, or type > for commands.";
    list.appendChild(node("li", "palette-none", text));
  }
  el("palette-input").setAttribute("aria-activedescendant", choices.length ? `palette-${selected}` : "");
  list.querySelector(".active")?.scrollIntoView({ block: "nearest" });
}

function update(): void {
  const text = el("palette-input").value;
  typed = text.replace(/^>|:\d+$/g, "").trim().toLowerCase();
  choices = find(text);
  selected = 0;
  paint();
}

function close(): void {
  el("palette").classList.add("hidden");
  returnTo?.focus?.();
  returnTo = null;
}

function accept(index: number): void {
  const choice = choices[index];
  if (!choice) return;
  close();
  void choice.run();
}

export function openPalette(start = ""): void {
  if (el("palette").classList.contains("hidden")) returnTo = document.activeElement as HTMLElement;
  el("palette").classList.remove("hidden");
  const input = el("palette-input");
  input.value = start;
  input.focus();
  update();
  if (!start && state.viewProject) {
    void refreshExplorer().then(() => {
      if (!el("palette").classList.contains("hidden") && !input.value) update();
    });
  }
}

export function initPalette(): void {
  const input = el("palette-input");
  input.oninput = update;
  input.onkeydown = (e) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step && choices.length) {
      selected = (selected + step + choices.length) % choices.length;
      paint();
    } else if (e.key === "Enter") accept(selected);
    else if (e.key === "Escape") close();
    else return;
    e.preventDefault();
  };
  input.onblur = () => el("palette").classList.add("hidden");
  el("command-center").onclick = () => openPalette();
}
