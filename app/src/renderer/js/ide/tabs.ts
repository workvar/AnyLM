// Open tabs in the editor area. Each project keeps its own set.
import { el, node } from "../dom.js";
import { showMenu } from "../menu.js";
import { state } from "../state.js";
import { fileIcon } from "./file-icons.js";
import { gitClass } from "./git-state.js";
import { icon } from "./icons.js";

export interface Tab {
  id: string;
  title: string;
  /** Shown when hovering, such as the full path. */
  hint: string;
  /** Icon name, or a path whose file icon to use. */
  icon: { name: string } | { path: string };
  host: UiElement;
  dirty?: boolean;
  /** Runs each time the tab comes to the front. */
  onShow?(): void;
  onFind?(): void;
  onSave?(): void | Promise<unknown>;
  /** Return false to keep the tab open. */
  beforeClose?(): boolean;
  onClose?(): void;
}

interface TabSet {
  tabs: Tab[];
  active: string;
}

export const HOME = "home";
const sets = new Map<string, TabSet>();
const listeners: Array<(tab: Tab | null) => void> = [];

function current(): TabSet {
  const id = state.viewProject?.id || "";
  if (!sets.has(id)) {
    const home: Tab = {
      id: HOME, title: "Chats and files", hint: "This project's chats and files",
      icon: { name: "home" }, host: el("project-home"),
    };
    sets.set(id, { tabs: [home], active: HOME });
  }
  return sets.get(id)!;
}

export function onTabChange(run: (tab: Tab | null) => void): void {
  listeners.push(run);
}

export const activeTab = (): Tab | null => {
  const { tabs, active } = current();
  return tabs.find((t) => t.id === active) || null;
};
export const openTabs = (): Tab[] => current().tabs;
export const findTab = (id: string): Tab | null => current().tabs.find((t) => t.id === id) || null;
export const hasUnsaved = (): boolean => [...sets.values()].some((set) => set.tabs.some((t) => t.dirty));

export function addTab(tab: Tab): void {
  const { tabs, active } = current();
  tabs.splice(tabs.findIndex((t) => t.id === active) + 1, 0, tab);
  el("editor-body").appendChild(tab.host);
}

export function activate(id: string): void {
  current().active = id;
  paintTabs();
  const tab = activeTab();
  tab?.onShow?.();
  for (const run of listeners) run(tab);
}

export function closeTab(id: string): boolean {
  const set = current();
  const index = set.tabs.findIndex((t) => t.id === id);
  if (index < 1) return false; // the overview stays
  const tab = set.tabs[index];
  if (tab.beforeClose && !tab.beforeClose()) return false;
  set.tabs.splice(index, 1);
  tab.onClose?.();
  tab.host.remove();
  if (set.active === id) activate(set.tabs[Math.min(index, set.tabs.length - 1)].id);
  else paintTabs();
  return true;
}

function closeMany(keep: (tab: Tab) => boolean): void {
  for (const tab of [...current().tabs]) if (!keep(tab) && !closeTab(tab.id) && tab.id !== HOME) return;
}

function tabButton(tab: Tab, active: boolean): UiElement {
  const item = node("div", `ed-tab${active ? " active" : ""}${tab.dirty ? " dirty" : ""}${"path" in tab.icon ? gitClass(tab.icon.path) : ""}`);
  item.title = tab.hint;
  const open = node("button", "ed-tab-open");
  open.type = "button";
  open.setAttribute("role", "tab");
  open.setAttribute("aria-selected", String(active));
  open.append("path" in tab.icon ? fileIcon(tab.icon.path) : icon(tab.icon.name), node("span", "", tab.title));
  open.onclick = () => activate(tab.id);
  item.appendChild(open);
  if (tab.id === HOME) return item;
  const close = node("button", "ed-tab-close");
  close.type = "button";
  close.setAttribute("aria-label", `Close ${tab.title}${tab.dirty ? " (not saved)" : ""}`);
  close.appendChild(icon("close"));
  close.onclick = () => closeTab(tab.id);
  item.appendChild(close);
  item.onauxclick = (e) => {
    if (e.button === 1) closeTab(tab.id);
  };
  item.oncontextmenu = (e) => {
    e.preventDefault();
    showMenu(e.clientX, e.clientY, [
      { label: "Close", onClick: () => void closeTab(tab.id) },
      { label: "Close others", onClick: () => closeMany((t) => t.id === tab.id) },
      { label: "Close all", onClick: () => closeMany(() => false) },
    ]);
  };
  return item;
}

export function paintTabs(): void {
  const { tabs, active } = current();
  const strip = el("editor-tabs");
  strip.replaceChildren(...tabs.map((tab) => tabButton(tab, tab.id === active)));
  strip.querySelector(".active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  const front = tabs.find((t) => t.id === active);
  for (const host of el("editor-body").children) host.classList.toggle("hidden", host !== front?.host);
}
