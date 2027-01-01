// Switches the main-area views and keeps the activity bar in sync.
import { el } from "./dom.js";
import { state } from "./state.js";

const listeners: Array<() => void> = [];

/** Run after every change of view. */
export function onView(run: () => void): void {
  listeners.push(run);
}

export function showView(view) {
  state.view = view;
  // An open project shows its editor, with its chat docked beside it.
  const inProjectChat = view === "convo" && state.mode === "project" && !!state.viewProject;
  const ide = view === "project" || inProjectChat;
  el("app").classList.toggle("ide", ide);
  el("projects-view").classList.toggle("hidden", view !== "projects");
  el("project-detail").classList.toggle("hidden", !ide);
  el("artifacts-view").classList.toggle("hidden", view !== "artifacts");
  el("convo-view").classList.toggle("hidden", view !== "convo");
  el("settings-view").classList.toggle("hidden", view !== "settings");

  // Models/org/tools/skills live as panels inside #settings-view; visibility
  // is owned by settings-hub selectSettingsSection, not by showView.
  for (const [id, owns] of [["projects-nav", "projects"], ["artifacts-nav", "artifacts"], ["settings-nav-btn", "settings"]]) {
    el(id)?.classList.toggle("active", owns === view);
  }
  for (const run of listeners) run();
}
