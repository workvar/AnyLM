// Starts the IDE frame. Called once, after sign-in or skipping it.
import { state } from "../state.js";
import { el } from "../dom.js";
import { initEditorArea } from "./editor-area.js";
import { initFileEvents } from "./events.js";
import { initExplorer } from "./explorer.js";
import { hydrateIcons } from "./icons.js";
import { initLayout } from "./layout.js";
import { initMlEvents } from "../ml/events.js";
import { initJobStatus } from "../ml/status-item.js";
import { initPalette } from "./palette.js";
import { initResize } from "./resize.js";
import { initSearchPane } from "./search-pane.js";
import { initStartLinks } from "./start-links.js";
import { activeTab, closeTab } from "./tabs.js";

export function initIde(): void {
  hydrateIcons();
  initLayout();
  initEditorArea();
  initExplorer();
  initSearchPane();
  initPalette();
  initResize();
  initFileEvents();
  initStartLinks();
  initMlEvents();
  initJobStatus();
}

const isIde = () => el("app").classList.contains("ide") && !!state.viewProject;

export function saveActive(): void {
  if (isIde()) void activeTab()?.onSave?.();
}

export function closeActive(): void {
  if (isIde()) closeTab(activeTab()?.id || "");
}

/** Find in the open file. False when there is none, or you are in the chat. */
export function findInFile(): boolean {
  const tab = isIde() ? activeTab() : null;
  if (!tab?.onFind || el("convo-view").contains(document.activeElement)) return false;
  tab.onFind();
  return true;
}
