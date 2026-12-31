// The Search pane: find text across the project's files.
import { call } from "../dev/call.js";
import { el, node } from "../dom.js";
import { state } from "../state.js";
import { showFile } from "./editor-area.js";
import { fileIcon } from "./file-icons.js";
import { icon } from "./icons.js";

const DELAY_MS = 250;
let timer: ReturnType<typeof setTimeout> | undefined;
let latest = 0;

function matchRow(path: string, match: SearchMatch): UiElement {
  const item = node("button", "search-match");
  item.type = "button";
  item.title = `Line ${match.line}`;
  item.append(match.before, node("mark", "", match.match), match.after);
  item.onclick = () => void showFile(path, match.line);
  return item;
}

function fileGroup({ path, matches }: SearchResult["files"][number]): UiElement {
  const group = node("details", "search-file");
  group.open = true;
  const head = node("summary");
  const folder = path.split("/").slice(0, -1).join("/");
  head.append(
    icon("chevron"),
    fileIcon(path),
    node("span", "tree-name", path.split("/").pop()),
    node("span", "dev-muted search-folder", folder),
    node("span", "search-count", String(matches.length))
  );
  head.title = path;
  group.append(head, ...matches.map((m) => matchRow(path, m)));
  return group;
}

async function run(): Promise<void> {
  const turn = ++latest;
  const summary = el("search-summary");
  const results = el("search-results");
  const query = el("search-query").value;
  if (!query || !state.viewProject) {
    results.replaceChildren();
    summary.textContent = "";
    return;
  }
  const pressed = (id: string) => el(id).getAttribute("aria-pressed") === "true";
  try {
    const found = await call("files.search", { query, matchCase: pressed("search-case"), regex: pressed("search-regex") });
    if (turn !== latest) return; // a newer search is running
    const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
    summary.textContent = found.matches
      ? `${found.truncated ? "First " : ""}${plural(found.matches, "line")} in ${plural(found.files.length, "file")}`
      : "No results.";
    results.replaceChildren(...found.files.map(fileGroup));
  } catch (e) {
    if (turn === latest) summary.textContent = (e as Error).message;
  }
}

/** Forget results that belong to another project. */
export function resetSearch(): void {
  void run();
}

export function initSearchPane(): void {
  el("search-query").oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void run(), DELAY_MS);
  };
  el("search-query").onkeydown = (e) => {
    if (e.key === "Enter") void run();
  };
  for (const id of ["search-case", "search-regex"]) {
    el(id).onclick = () => {
      el(id).setAttribute("aria-pressed", String(el(id).getAttribute("aria-pressed") !== "true"));
      void run();
    };
  }
}
