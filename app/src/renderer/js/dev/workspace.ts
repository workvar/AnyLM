// The Dev tools tab of a project: a list of tools and the one that is open.
import { el, node } from "../dom.js";
import { architecturePanel } from "./architecture.js";
import { browserPanel } from "./browser.js";
import { coveragePanel } from "./coverage.js";
import { databasePanel } from "./database.js";
import { docsPanel } from "./docs.js";
import { editsPanel } from "./edits.js";
import { evalsPanel } from "./evals.js";
import { filesPanel } from "./files.js";
import { packagesPanel } from "./packages.js";
import type { Panel, Workspace } from "./panel.js";
import { releasePanel } from "./release.js";
import { requestsPanel } from "./requests.js";
import { rulesPanel } from "./rules.js";
import { setupPanel } from "./setup.js";
import { tasksPanel } from "./tasks.js";
import { tracePanel } from "./trace.js";
import { createNotice } from "./ui.js";

const GROUPS: Array<[string, Panel[]]> = [
  ["Code", [filesPanel, architecturePanel, coveragePanel, tracePanel]],
  ["AI work", [tasksPanel, editsPanel, rulesPanel, evalsPanel]],
  ["Run", [browserPanel, requestsPanel, databasePanel]],
  ["Project", [setupPanel, packagesPanel, docsPanel, releasePanel]],
];
const PANELS = new Map(GROUPS.flatMap(([, panels]) => panels).map((panel) => [panel.id, panel]));

let leave: (() => void) | null = null;
let openId = filesPanel.id;

function show(id: string, target?: unknown): void {
  const panel = PANELS.get(id) || filesPanel;
  closeWorkspace();
  openId = panel.id;
  for (const b of el("dev-nav").querySelectorAll("button")) {
    const active = b.dataset.panel === openId;
    b.classList.toggle("active", active);
    if (active) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  const host = el("dev-panel");
  host.innerHTML = "";
  host.append(node("h2", "", panel.title), node("p", "dev-help", panel.help));
  // Each visit gets its own body, so a slow reply cannot paint over the next.
  const body = node("div", "dev-body");
  host.appendChild(body);
  const result = panel.render(body, workspace, target);
  if (typeof result === "function") leave = result;
  else if (result) {
    result.catch((e) => {
      const notice = createNotice();
      notice.fail(e);
      body.appendChild(notice.root);
    });
  }
}

const workspace: Workspace = { show };

export function initWorkspace(): void {
  const nav = el("dev-nav");
  for (const [name, panels] of GROUPS) {
    nav.appendChild(node("div", "dev-nav-group", name));
    for (const panel of panels) {
      const b = node("button", "", panel.title);
      b.type = "button";
      b.dataset.panel = panel.id;
      b.onclick = () => show(panel.id);
      nav.appendChild(b);
    }
  }
}

export function openWorkspace(): void {
  show(openId);
}

export function closeWorkspace(): void {
  leave?.();
  leave = null;
}
