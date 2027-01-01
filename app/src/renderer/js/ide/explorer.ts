// The Explorer pane: the project's files as a tree, with git marks.
import { call } from "../dev/call.js";
import { copyText } from "../dev/ui.js";
import { el, node } from "../dom.js";
import { showMenu, type MenuEntry } from "../menu.js";
import { promptText } from "../prompt.js";
import { state } from "../state.js";
import { showFile } from "./editor-area.js";
import { filesChanged, onFilesChanged, onShowInTree } from "./events.js";
import { fileIcon } from "./file-icons.js";
import { forgetFile, isFileTab } from "./file-tab.js";
import { setGitFiles } from "./git-state.js";
import { icon } from "./icons.js";
import { paintBranch } from "./status-bar.js";
import { activeTab, onTabChange, openTabs, paintTabs } from "./tabs.js";
import { buildTree, parentsOf, type TreeFolder } from "./tree-model.js";

interface ProjectTree {
  files: string[];
  git: GitStatus;
  open: Set<string>;
  /** Folders made here that hold nothing yet. */
  empty: Set<string>;
}

const trees = new Map<string, ProjectTree>();
const NO_GIT: GitStatus = { branch: null, files: {} };

export const projectFiles = (): string[] => trees.get(state.viewProject?.id)?.files || [];

function treeOf(id: string): ProjectTree {
  if (!trees.has(id)) trees.set(id, { files: [], git: NO_GIT, open: new Set(), empty: new Set() });
  return trees.get(id)!;
}

export async function refreshExplorer(): Promise<void> {
  const id = state.viewProject?.id;
  if (!id) return paint();
  const tree = treeOf(id);
  try {
    const [files, git] = await Promise.all([call("files.list", {}), call("git.status", {})]);
    // A file that git calls deleted is gone from the list already.
    Object.assign(tree, { files, git });
    if (state.viewProject?.id === id) {
      setGitFiles(git.files);
      paintTabs();
    }
  } catch (e) {
    console.warn("explorer:", e);
  }
  if (state.viewProject?.id === id) paint();
}

function attempt(action: () => Promise<unknown>): () => Promise<void> {
  return async () => {
    try {
      await action();
    } catch (e) {
      alert((e as Error).message);
    }
    filesChanged();
  };
}

const inside = (folder: string, name: string) => (folder ? `${folder}/${name}` : name);

export const newFile = (folder = "") =>
  attempt(async () => {
    const name = await promptText(folder ? `New file in ${folder}` : "New file", "");
    if (!name) return;
    const path = await call("files.create", { path: inside(folder, name), folder: false });
    await refreshExplorer();
    await showFile(path);
  })();

export const newFolder = (folder = "") =>
  attempt(async () => {
    const name = await promptText(folder ? `New folder in ${folder}` : "New folder", "");
    if (!name) return;
    const tree = treeOf(state.viewProject.id);
    const path = await call("files.create", { path: inside(folder, name), folder: true });
    tree.empty.add(path);
    for (const parent of [...parentsOf(path), path]) tree.open.add(parent);
  })();

function unsavedIn(path: string): boolean {
  return openTabs().some((t) => isFileTab(t) && t.dirty && (t.path === path || t.path.startsWith(`${path}/`)));
}

function itemMenu(path: string, isFolder: boolean, x: number, y: number): void {
  const home = isFolder ? path : parentsOf(path).pop() || "";
  const items: MenuEntry[] = isFolder ? [] : [{ label: "Open", onClick: () => showFile(path) }];
  items.push(
    { label: "New file…", onClick: () => newFile(home) },
    { label: "New folder…", onClick: () => newFolder(home) },
    { separator: true },
    {
      label: "Rename or move…",
      onClick: attempt(async () => {
        if (unsavedIn(path)) throw new Error("Save your changes first.");
        const to = await promptText("New name or path", path);
        if (!to || to === path) return;
        const moved = await call("files.rename", { path, to });
        treeOf(state.viewProject.id).empty.delete(path);
        forgetFile(path, [...openTabs()]);
        if (!isFolder) await showFile(moved);
      }),
    },
    { label: "Copy path", onClick: () => copyText(path) },
    { label: "Show in folder", onClick: attempt(() => call("files.reveal", { path })) },
    { separator: true },
    {
      label: "Move to trash",
      danger: true,
      onClick: attempt(async () => {
        if (!confirm(`Move ${path} to the trash?`)) return;
        await call("files.trash", { path });
        treeOf(state.viewProject.id).empty.delete(path);
        forgetFile(path, [...openTabs()]);
      }),
    }
  );
  showMenu(x, y, items);
}

function row(path: string, name: string, depth: number, isFolder: boolean, tree: ProjectTree): UiElement {
  const item = node("button", "tree-row");
  item.type = "button";
  item.dataset.path = path;
  item.title = path;
  item.style.setProperty("--depth", String(depth));
  item.setAttribute("aria-level", String(depth + 1));
  item.setAttribute("role", "treeitem");
  if (isFolder) {
    const open = tree.open.has(path);
    item.setAttribute("aria-expanded", String(open));
    item.append(icon("chevron"));
    if (Object.keys(tree.git.files).some((f) => f.startsWith(`${path}/`))) item.classList.add("git-M");
  } else {
    item.append(fileIcon(path));
  }
  item.append(node("span", "tree-name", name));
  const letter = tree.git.files[path];
  if (!isFolder && letter) {
    item.classList.add(`git-${letter}`);
    const mark = node("span", "tree-git", letter);
    mark.title = letter === "U" ? "New" : "Modified";
    item.append(mark);
  }
  item.onclick = () => {
    if (!isFolder) return void showFile(path);
    if (!tree.open.delete(path)) tree.open.add(path);
    paint();
    el("explorer-tree").querySelector(`[data-path="${CSS.escape(path)}"]`)?.focus();
  };
  item.oncontextmenu = (e) => {
    e.preventDefault();
    itemMenu(path, isFolder, e.clientX, e.clientY);
  };
  return item;
}

/** Arrow keys move through the tree and open or close folders. */
function onKey(e: KeyboardEvent): void {
  const rows = [...el("explorer-tree").querySelectorAll(".tree-row")];
  const at = rows.indexOf(document.activeElement as UiElement);
  if (at < 0) return;
  const expanded = rows[at].getAttribute("aria-expanded");
  if (e.key === "ArrowDown") rows[at + 1]?.focus();
  else if (e.key === "ArrowUp") rows[at - 1]?.focus();
  else if (e.key === "ArrowRight" && expanded === "false") rows[at].click();
  else if (e.key === "ArrowLeft" && expanded === "true") rows[at].click();
  else return;
  e.preventDefault();
}

function paint(): void {
  const host = el("explorer-tree");
  const project = state.viewProject;
  el("pane-explorer").classList.toggle("no-project", !project);
  el("explorer-name").textContent = project?.name || "";
  if (!project) {
    host.replaceChildren();
    paintBranch(null, 0);
    return;
  }
  const tree = treeOf(project.id);
  const rows: UiElement[] = [];
  const walk = (folder: TreeFolder, depth: number) => {
    for (const child of folder.folders) {
      rows.push(row(child.path, child.name, depth, true, tree));
      if (tree.open.has(child.path)) walk(child, depth + 1);
    }
    for (const file of folder.files) rows.push(row(file.path, file.name, depth, false, tree));
  };
  walk(buildTree(tree.files, tree.empty), 0);
  host.replaceChildren(...rows);
  if (!rows.length) host.appendChild(node("div", "pane-empty", "This folder is empty. Create a file, or ask an AI to start."));
  paintBranch(tree.git.branch, Object.keys(tree.git.files).length);
  markActive();
}

/** Open the folders down to a path and put the focus on it. */
function reveal(path: string): void {
  if (!state.viewProject) return;
  const { open } = treeOf(state.viewProject.id);
  for (const parent of parentsOf(path)) open.add(parent);
  paint();
  const item = el("explorer-tree").querySelector(`[data-path="${CSS.escape(path)}"]`);
  item?.scrollIntoView({ block: "nearest" });
  item?.focus();
}

function markActive(): void {
  const tab = activeTab();
  const path = isFileTab(tab) ? tab.path : null;
  for (const item of el("explorer-tree").querySelectorAll(".tree-row")) {
    item.classList.toggle("active", item.dataset.path === path);
  }
}

export function initExplorer(): void {
  el("explorer-new-file").onclick = () => void newFile();
  el("explorer-new-folder").onclick = () => void newFolder();
  el("explorer-refresh").onclick = () => void refreshExplorer();
  el("explorer-collapse").onclick = () => {
    if (state.viewProject) treeOf(state.viewProject.id).open.clear();
    paint();
  };
  el("explorer-tree").onkeydown = onKey;
  onFilesChanged(() => void refreshExplorer());
  onShowInTree(reveal);
  onTabChange((tab) => {
    if (isFileTab(tab) && state.viewProject) {
      const { open } = treeOf(state.viewProject.id);
      const hidden = parentsOf(tab.path).filter((p) => !open.has(p));
      for (const parent of hidden) open.add(parent);
      if (hidden.length) paint();
      el("explorer-tree").querySelector(`[data-path="${CSS.escape(tab.path)}"]`)?.scrollIntoView({ block: "nearest" });
    }
    markActive();
  });
}
