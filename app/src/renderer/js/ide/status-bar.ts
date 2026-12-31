// The strip along the bottom: branch, services, cursor, language and model.
import { el } from "../dom.js";

export function paintBranch(branch: string | null, changed: number): void {
  el("sb-branch").classList.toggle("hidden", !branch);
  el("sb-branch-name").textContent = branch ? `${branch}${changed ? ` (${changed} changed)` : ""}` : "";
}

export function paintCursor(line: number, column: number): void {
  el("sb-cursor").textContent = `Ln ${line}, Col ${column}`;
}

export function paintFileInfo(path: string, language: string): void {
  el("sb-language").textContent = language;
  el("sb-path").textContent = path;
}

export function clearFileInfo(): void {
  for (const id of ["sb-cursor", "sb-language", "sb-path"]) el(id).textContent = "";
}
