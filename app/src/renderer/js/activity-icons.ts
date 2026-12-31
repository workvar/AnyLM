// One small glyph per tool family, so a glance at the trail says what kind of
// work is happening (reading, writing, shell, network) before the words do.
import { node } from "./dom.js";
import { icon } from "./ide/icons.js";

const NAMES: Record<string, string> = {
  read: "eye",
  search: "search",
  write: "edit",
  delete: "trash",
  document: "file",
  shell: "terminal",
  network: "globe",
  ask: "question",
  clock: "clock",
};

/** The icon of a tool family; falls back to a generic one. */
export function iconFor(kind: string): HTMLElement {
  const wrap = node("span", "act-icon");
  wrap.append(icon(NAMES[kind] || "tools"));
  return wrap;
}

// Duplicated from main/activity-labels.ts on purpose: the renderer must be able
// to draw an icon for an event that arrived before (or without) a kind field.
const KINDS: Record<string, string> = {
  read_file: "read",
  list_directory: "read",
  find_files: "search",
  web_search: "search",
  http_fetch: "network",
  write_file: "write",
  create_directory: "write",
  create_project: "write",
  move_path: "write",
  copy_path: "write",
  delete_path: "delete",
  generate_document: "document",
  run_shell: "shell",
  open_app_or_url: "shell",
  ask_user: "ask",
  get_time: "clock",
};

export function kindOf(toolName: string): string {
  return KINDS[toolName] || "tool";
}
