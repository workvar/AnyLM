// The frame of the window: activity bar, side bar panes, editor and chat panel.
import { el, node, qsa } from "../dom.js";
import type { Panel } from "../dev/panel.js";
import { PANEL_GROUPS } from "../dev/panels.js";
import { jobBar } from "../ml/job-bar.js";
import { STUDIO_PANELS } from "../ml/panels.js";
import { onView } from "../nav.js";
import { loadProjects, openProject, paintProjectHome } from "../projects.js";
import { state } from "../state.js";
import { showView } from "../nav.js";
import { showTool } from "./editor-area.js";
import { onShowInTree } from "./events.js";
import { refreshExplorer } from "./explorer.js";
import { icon } from "./icons.js";
import { resetSearch } from "./search-pane.js";
import { activate, activeTab, onTabChange } from "./tabs.js";
import { toolIcon } from "./tool-icons.js";

export type Pane = "studio" | "explorer" | "search" | "chats" | "tools";

const NEEDS_PROJECT: Pane[] = ["studio", "explorer", "search", "tools"];
const PANES: Pane[] = ["studio", "explorer", "search", "chats", "tools"];
/** Projects whose Model studio tab has been opened once already. */
const studioOpened = new Set<string>();
let pane: Pane = "chats";
let shownProject = "";

const app = () => el("app");
const isIde = () => app().classList.contains("ide");

export function toggleSidebar(): void {
  const collapsed = app().classList.toggle("sidebar-collapsed");
  void window.api.setSettings({ sidebarCollapsed: collapsed });
  paintFrame();
}

export function toggleChat(): void {
  if (!isIde()) return;
  const hidden = app().classList.toggle("chat-hidden");
  localStorage.setItem("ide-chat-hidden", hidden ? "1" : "");
  paintFrame();
  if (!hidden) el("chat-input").focus();
}

export function openProjects(): void {
  showView("projects");
  void loadProjects();
}

/** Back to the open project from a page such as Settings. */
export async function returnToProject(): Promise<void> {
  const project = state.viewProject;
  if (!project || isIde()) return;
  if (state.mode === "project" && state.thread && state.current?.id === project.id) showView("convo");
  else await openProject(project.id);
}

function selectPane(next: Pane): void {
  pane = next;
  for (const name of PANES) el(`pane-${name}`).classList.toggle("hidden", name !== next);
  paintFrame();
}

export function showPane(next: Pane): void {
  if (app().classList.contains("sidebar-collapsed")) toggleSidebar();
  selectPane(next);
  if (NEEDS_PROJECT.includes(next)) void returnToProject();
  if (next === "search") el("search-query").focus();
}

function paintFrame(): void {
  const collapsed = app().classList.contains("sidebar-collapsed");
  for (const b of qsa("#activity-bar [data-pane]")) {
    b.classList.toggle("active", !collapsed && b.dataset.pane === pane);
    b.setAttribute("aria-pressed", String(!collapsed && b.dataset.pane === pane));
  }
  el("toggle-side").setAttribute("aria-pressed", String(!collapsed));
  el("toggle-chat").setAttribute("aria-pressed", String(isIde() && !app().classList.contains("chat-hidden")));
  el("toggle-chat").disabled = !isIde();
}

/** Runs after every change of view: is a project open, and is it a new one? */
function sync(): void {
  const ide = isIde();
  const id = state.viewProject?.id || "";
  if (ide && id !== shownProject) {
    shownProject = id;
    paintProjectHome();
    activate(activeTab()!.id);
    void refreshExplorer();
    resetSearch();
    // Model work comes first: a project opens on its Model studio.
    if (!studioOpened.has(id)) {
      studioOpened.add(id);
      showTool("studio");
    }
    selectPane("studio");
  } else if (ide) {
    activeTab()?.onShow?.();
  } else if (state.view === "convo") {
    selectPane("chats");
  }
  const place = ide ? state.viewProject.name : "";
  el("command-center-text").textContent = place ? `Search ${place}` : "Search files and commands";
  paintFrame();
}

function buildToolList(): void {
  const nav = el("dev-nav");
  for (const [name, panels] of PANEL_GROUPS) nav.appendChild(panelSection(name, panels));
}

/** A folding list of screens that open as tabs. */
function panelSection(name: string, panels: Panel[]): UiElement {
  const section = node("details", "pane-section");
  section.open = true;
  const head = node("summary");
  head.append(icon("chevron"), node("span", "section-title", name));
  section.append(head);
  for (const panel of panels) {
    const b = node("button", "tree-row");
    b.type = "button";
    b.dataset.panel = panel.id;
    b.title = panel.help;
    b.append(icon(toolIcon(panel.id)), node("span", "tree-name", panel.title));
    b.onclick = async () => {
      await returnToProject();
      if (isIde()) showTool(panel.id);
    };
    section.appendChild(b);
  }
  return section;
}

function buildStudioList(): void {
  const watch = new Set(["studio", "usage"]);
  el("studio-nav").append(
    panelSection("Overview", STUDIO_PANELS.filter((p) => watch.has(p.id))),
    panelSection("Build a model", STUDIO_PANELS.filter((p) => !watch.has(p.id)))
  );
  el("studio-job").appendChild(jobBar().root);
}

export function initLayout(): void {
  buildToolList();
  buildStudioList();
  if (localStorage.getItem("ide-chat-hidden")) app().classList.add("chat-hidden");
  for (const b of qsa("#activity-bar [data-pane]")) {
    b.onclick = () => {
      const same = b.dataset.pane === pane && !app().classList.contains("sidebar-collapsed");
      if (same && (isIde() || pane === "chats")) toggleSidebar();
      else showPane(b.dataset.pane as Pane);
    };
  }
  for (const b of qsa(".open-projects")) b.onclick = openProjects;
  el("toggle-side").onclick = toggleSidebar;
  el("toggle-chat").onclick = toggleChat;
  onView(sync);
  onShowInTree(() => showPane("explorer"));
  onTabChange((tab) => {
    for (const b of qsa("#dev-nav button, #studio-nav button")) b.classList.toggle("active", tab?.id === `tool:${b.dataset.panel}`);
  });
  selectPane("chats");
}
