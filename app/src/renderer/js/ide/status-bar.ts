// The strip along the bottom: branch, services, cursor, file format, language.
import { el } from "../dom.js";

export interface FileFormat {
  language: string;
  /** One step of indentation: a tab or some spaces. */
  indent: string;
  crlf: boolean;
}

const FILE_ITEMS = ["sb-cursor", "sb-indent", "sb-encoding", "sb-eol", "sb-language"];

export function paintBranch(branch: string | null, changed: number): void {
  el("sb-branch").classList.toggle("hidden", !branch);
  el("sb-branch-name").textContent = branch ? `${branch}${changed ? "*" : ""}` : "";
  el("sb-branch").title = `Git branch${changed ? `, ${changed} changed` : ""}`;
}

export function paintCursor(line: number, column: number): void {
  el("sb-cursor").textContent = `Ln ${line}, Col ${column}`;
}

export function paintFileInfo({ language, indent, crlf }: FileFormat): void {
  el("sb-indent").textContent = indent === "\t" ? "Tabs" : `Spaces: ${indent.length}`;
  el("sb-encoding").textContent = "UTF-8";
  el("sb-eol").textContent = crlf ? "CRLF" : "LF";
  el("sb-language").textContent = language;
}

export function clearFileInfo(): void {
  for (const id of FILE_ITEMS) el(id).textContent = "";
}
