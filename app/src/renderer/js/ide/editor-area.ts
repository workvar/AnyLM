// The middle of the window: files and tools, each in a tab.
import { node } from "../dom.js";
import { PANELS } from "../dev/panels.js";
import type { Workspace } from "../dev/panel.js";
import { createNotice } from "../dev/ui.js";
import { state } from "../state.js";
import { onFilesChanged } from "./events.js";
import { isFileTab, openFile } from "./file-tab.js";
import { clearFileInfo } from "./status-bar.js";
import { toolIcon } from "./tool-icons.js";
import { activate, addTab, findTab, hasUnsaved, onTabChange, openTabs, type Tab } from "./tabs.js";

interface ToolTab extends Tab {
  /** What to show the next time the tab comes to the front. */
  aim(target: unknown): void;
}

function reportProblem(text: string): void {
  alert(text.charAt(0).toUpperCase() + text.slice(1));
}

export async function showFile(path: string, line?: number): Promise<void> {
  try {
    await openFile(path, line, (editId) => showTool("edits", editId));
  } catch (e) {
    reportProblem((e as Error).message);
  }
}

function toolTab(id: string): ToolTab {
  const panel = PANELS.get(id)!;
  const host = node("div", `dev-panel ${panel.className || ""}`.trim());
  let leave: (() => void) | null = null;
  let drawn = false;
  let next: unknown;
  const close = () => {
    leave?.();
    leave = null;
  };
  const open = () => {
    close();
    drawn = true;
    const target = next;
    next = undefined;
    // Each visit gets its own body, so a slow reply cannot paint over the next.
    const body = node("div", "dev-body");
    host.replaceChildren(node("h2", "", panel.title), node("p", "dev-help", panel.help), body);
    const result = panel.render(body, workspace, target);
    if (typeof result === "function") leave = result;
    else if (result) {
      result.then((done) => {
        if (typeof done !== "function") return;
        // A later visit already replaced this body: clean up at once.
        if (body.isConnected) leave = done;
        else done();
      }, (e) => {
        const notice = createNotice();
        notice.fail(e);
        body.appendChild(notice.root);
      });
    }
  };
  return {
    id: `tool:${id}`,
    title: panel.title,
    hint: panel.help,
    icon: { name: toolIcon(id) },
    host,
    aim: (target) => {
      next = target;
      drawn = false;
    },
    // Tools you type into keep what you typed; the others show fresh results.
    onShow: () => {
      if (!drawn || !panel.keep) open();
    },
    onClose: close,
  };
}

export function showTool(id: string, target?: unknown): void {
  const existing = findTab(`tool:${id}`) as ToolTab | null;
  const tab = existing || toolTab(id);
  if (!existing) addTab(tab);
  if (target !== undefined) tab.aim(target);
  activate(tab.id);
}

const workspace: Workspace = {
  show(panel, target) {
    if (panel !== "files") return showTool(panel, target);
    const { path, line } = target as { path: string; line?: number };
    void showFile(path, line);
  },
};

export function initEditorArea(): void {
  onTabChange((tab) => {
    if (!isFileTab(tab)) clearFileInfo();
  });
  onFilesChanged(() => {
    if (!state.viewProject) return;
    for (const tab of openTabs()) if (isFileTab(tab)) void tab.refresh();
  });
  // main.ts asks before closing the window when this blocks it.
  window.addEventListener("beforeunload", (e) => {
    if (hasUnsaved()) e.preventDefault();
  });
}
