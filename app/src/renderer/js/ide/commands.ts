// Everything the command palette can do.
import { openArtifactsPane } from "../artifacts.js";
import { createChat } from "../chats.js";
import { PANEL_GROUPS } from "../dev/panels.js";
import { STUDIO_PANELS } from "../ml/panels.js";
import { createProject, openProjectSettings } from "../projects.js";
import { openSettingsHub, type SettingsSection } from "../settings-hub.js";
import { state } from "../state.js";
import { createProjectThread } from "../threads.js";
import { showTool } from "./editor-area.js";
import { newFile, newFolder } from "./explorer.js";
import { openProjects, returnToProject, showPane, toggleChat, toggleSidebar } from "./layout.js";
import { activeTab, closeTab } from "./tabs.js";

export interface Command {
  label: string;
  keys?: string;
  run(): unknown;
}

const isMac = window.api.platform === "darwin";
/** "Mod+Shift+P" as this system writes it. */
const keys = (text: string) =>
  isMac ? text.replace("Mod+", "⌘").replace("Shift+", "⇧") : text.replace("Mod", "Ctrl");

export async function newChatHere(): Promise<void> {
  if (!state.viewProject || !document.getElementById("app")!.classList.contains("ide")) return createChat();
  state.current = state.viewProject;
  await createProjectThread();
}

async function openTool(id: string): Promise<void> {
  await returnToProject();
  showTool(id);
}

const SETTINGS: Array<[SettingsSection, string]> = [
  ["general", "General"], ["models", "Models"], ["tools", "Tools"], ["skills", "Skills"],
  ["customize", "Customize"], ["privacy", "Privacy"], ["org", "Organization"],
];

export function commands(): Command[] {
  const inProject: Command[] = !state.viewProject
    ? []
    : [
        { label: "File: New file", run: () => newFile() },
        { label: "File: New folder", run: () => newFolder() },
        { label: "File: Save", keys: keys("Mod+S"), run: () => activeTab()?.onSave?.() },
        { label: "File: Close tab", keys: keys("Mod+W"), run: () => closeTab(activeTab()?.id || "") },
        { label: "Search: Find in files", keys: keys("Mod+Shift+F"), run: () => showPane("search") },
        { label: "Project: Settings and context", run: () => {
          state.current = state.viewProject;
          openProjectSettings();
        } },
        ...STUDIO_PANELS.map((p) => ({ label: `Model: ${p.title}`, run: () => openTool(p.id) })),
        ...PANEL_GROUPS.flatMap(([, panels]) => panels).map((p) => ({ label: `Dev tools: ${p.title}`, run: () => openTool(p.id) })),
      ];
  return [
    ...inProject,
    { label: "Chat: New chat", run: newChatHere },
    { label: "Chat: New chat without a project", keys: keys("Mod+N"), run: () => createChat() },
    { label: "Project: New project", keys: keys("Mod+Shift+N"), run: () => createProject() },
    { label: "Project: Open a project", run: openProjects },
    { label: "View: Model studio", keys: keys("Mod+Shift+M"), run: () => showPane("studio") },
    { label: "View: Explorer", keys: keys("Mod+Shift+E"), run: () => showPane("explorer") },
    { label: "View: Chats", run: () => showPane("chats") },
    { label: "View: Dev tools", keys: keys("Mod+Shift+D"), run: () => showPane("tools") },
    { label: "View: Artifacts", run: () => openArtifactsPane() },
    { label: "View: Toggle side bar", keys: keys("Mod+B"), run: toggleSidebar },
    { label: "View: Toggle chat panel", keys: keys("Mod+L"), run: toggleChat },
    ...SETTINGS.map(([id, name]) => ({ label: `Settings: ${name}`, run: () => openSettingsHub(id) })),
  ];
}
