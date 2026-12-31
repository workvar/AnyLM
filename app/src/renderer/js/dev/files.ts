// Code viewer: who wrote each line, and which lines the tests run.
import { node } from "../dom.js";
import { call } from "./call.js";
import type { FileTarget, Panel, Workspace } from "./panel.js";
import { createNotice, empty, input, link, shortDate } from "./ui.js";

const MAX_LISTED = 500;
const MAX_LINES = 20_000;

function coverageClass(hits: number | null | undefined): string {
  if (hits === null || hits === undefined) return "";
  return hits > 0 ? " covered" : " missed";
}

function describe(author: LineAuthor, workspace: Workspace): UiElement {
  const box = node("div", "dev-author");
  box.append(
    node("strong", "", author.model || "Unknown model"),
    node("span", "", ` on ${shortDate(author.at)}`),
    node("p", "", author.prompt ? `Asked: ${author.prompt}` : "The request was not recorded."),
    link("Open this edit", () => workspace.show("edits", author.editId))
  );
  return box;
}

function legend(file: DevFile): UiElement {
  const box = node("div", "dev-legend");
  const written = file.authors.filter(Boolean).length;
  box.appendChild(node("span", "ai", `${written} of ${file.authors.length} lines written by AI`));
  if (file.coverage) {
    const measured = file.coverage.filter((h) => h !== null);
    const run = measured.filter((h) => h! > 0).length;
    box.append(node("span", "covered", `${run} lines run by tests`));
    box.append(node("span", "missed", `${measured.length - run} not run`));
  }
  return box;
}

function paintFile(host: UiElement, file: DevFile, line: number | undefined, workspace: Workspace): void {
  host.innerHTML = "";
  const details = node("div", "dev-author-slot");
  host.append(node("div", "dev-file-name", file.path), legend(file), details);
  const lines = file.text.replace(/\r\n/g, "\n").split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  const code = node("div", "dev-code");
  lines.slice(0, MAX_LINES).forEach((text, i) => {
    const author = file.authors[i];
    const r = node("div", `dev-line${coverageClass(file.coverage?.[i])}${line === i + 1 ? " target" : ""}`);
    const mark = node(author ? "button" : "span", author ? "dev-mark ai" : "dev-mark");
    if (author) {
      mark.type = "button";
      mark.title = `${author.model}: ${author.prompt}`;
      mark.setAttribute("aria-label", `Line ${i + 1} was written by ${author.model}`);
      mark.onclick = () => details.replaceChildren(describe(author, workspace));
    }
    r.append(mark, node("span", "dev-number", String(i + 1)), node("span", "dev-text", text || " "));
    code.appendChild(r);
  });
  host.appendChild(code);
  if (lines.length > MAX_LINES) host.appendChild(empty(`Only the first ${MAX_LINES} lines are shown.`));
  code.querySelector(".target")?.scrollIntoView({ block: "center" });
}

async function render(body: UiElement, workspace: Workspace, target?: FileTarget): Promise<void> {
  const notice = createNotice();
  const search = input("Find a file");
  const list = node("div", "dev-list");
  const side = node("div", "dev-side");
  side.append(search, list);
  const viewer = node("div", "dev-main");
  viewer.appendChild(empty("Choose a file to read it."));
  const split = node("div", "dev-split");
  split.append(side, viewer);
  body.append(notice.root, split);

  let current = "";
  const openFile = async (path: string, line?: number) => {
    current = path;
    notice.clear();
    paintList();
    try {
      const file = await call("files.read", { path });
      if (current === path) paintFile(viewer, file, line, workspace);
    } catch (e) {
      if (current === path) notice.fail(e);
    }
  };
  const files = await call("files.list", {});
  const paintList = () => {
    const wanted = search.value.trim().toLowerCase();
    const found = files.filter((f) => f.toLowerCase().includes(wanted));
    list.innerHTML = "";
    for (const path of found.slice(0, MAX_LISTED)) {
      const item = link(path, () => void openFile(path));
      item.title = path;
      item.classList.toggle("active", path === current);
      list.appendChild(item);
    }
    if (!found.length) list.appendChild(empty(files.length ? "No matches." : "This folder is empty."));
    if (found.length > MAX_LISTED) list.appendChild(empty(`${found.length - MAX_LISTED} more. Search to narrow.`));
  };
  search.oninput = paintList;
  paintList();
  if (target?.path) await openFile(target.path, target.line);
}

export const filesPanel: Panel = {
  id: "files",
  title: "Code viewer",
  help: "Read the project's files. A coloured mark shows lines an AI wrote; click it to see which one and why.",
  render,
};
