// Wire native application-menu actions into renderer navigation / creation.
import { el } from "./dom.js";
import { createChat } from "./chats.js";
import { createProject, openProject } from "./projects.js";
import { createProjectThread } from "./threads.js";
import { openSettingsHub } from "./settings-hub.js";
import { closeActive, findInFile, saveActive } from "./ide/index.js";
import { openProjects, showPane, toggleChat, toggleSidebar } from "./ide/layout.js";
import { openPalette } from "./ide/palette.js";
import { toggleRail } from "./rail/index.js";
import { syncMenuContext, currentMenuProject } from "./menu-context.js";

function focusSidebarSearch(): void {
  const input = el("sidebar-search");
  if (!input) return;
  showPane("chats");
  const anyInput = input as UiElement & { focusInput?: () => void };
  if (typeof anyInput.focusInput === "function") anyInput.focusInput();
  else anyInput.focus?.();
  anyInput.select?.();
}

async function newProjectChat(): Promise<void> {
  const p = currentMenuProject();
  if (!p) return;
  await openProject(p.id);
  await createProjectThread();
}

export function initAppMenu(): void {
  syncMenuContext();
  window.api.onMenuAction((msg) => {
    const action = msg && msg.action;
    if (action === "settings") openSettingsHub("general");
    else if (action === "settings-section") openSettingsHub(String(msg.section || "general"));
    else if (action === "new-chat") createChat();
    else if (action === "new-project-chat") newProjectChat();
    else if (action === "new-project") createProject();
    else if (action === "search") focusSidebarSearch();
    else if (action === "sidebar") toggleSidebar();
    else if (action === "rail") toggleRail();
    else if (action === "check-updates") window.api.checkForUpdate();
    else if (action === "projects") {
      openProjects();
      syncMenuContext();
    } else if (action === "go-to-file") openPalette();
    else if (action === "commands") openPalette(">");
    else if (action === "save") saveActive();
    else if (action === "close-tab") closeActive();
    else if (action === "find") {
      if (!findInFile()) focusSidebarSearch();
    } else if (action === "find-in-files") showPane("search");
    else if (action === "explorer") showPane("explorer");
    else if (action === "dev-tools") showPane("tools");
    else if (action === "chat-panel") toggleChat();
  });
}

export { syncMenuContext } from "./menu-context.js";
