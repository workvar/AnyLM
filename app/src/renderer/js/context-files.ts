// The Context tab of project settings: add files by picking or dropping them,
// follow their import, and remove them.
import { el, node } from "./dom.js";
import { uploadOf } from "./file-upload.js";
import { state } from "./state.js";

interface Import {
  projectId: string;
  name: string;
  status: string;
  /** Set when the import failed; the row then stays until dismissed. */
  error: string | null;
}

let imports: Import[] = [];
let queue: Promise<void> = Promise.resolve();
let onChanged: () => Promise<void> = async () => {};

function statusText({ phase, done, total }: ContextProgress): string {
  if (phase === "reading") return "Reading…";
  if (phase === "summarizing") return "Summarizing…";
  return total ? `Indexing ${done || 0} of ${total}…` : "Indexing…";
}

function storedText(c: ProjectContext): string {
  const count = c.chunkCount || 0;
  if (c.embedded) return `Searchable, ${count} part${count === 1 ? "" : "s"}`;
  if (c.embedError) return `Summary only: ${c.embedError}. Remove it and add it again to retry.`;
  return "Summary only";
}

function row(name: string, action: UiElement) {
  const li = node("li", "ctx-item");
  const head = node("div", "ctx-name");
  head.appendChild(node("span", "", name));
  head.appendChild(action);
  li.appendChild(head);
  return li;
}

function textButton(label: string, about: string, onClick: () => void) {
  const button = node("button", "ctx-action", label);
  button.type = "button";
  button.setAttribute("aria-label", `${label} ${about}`);
  button.onclick = onClick;
  return button;
}

function storedRow(c: ProjectContext) {
  const li = row(c.name, textButton("Remove", c.name, () => void removeFile(c.id)));
  if (c.summary) li.appendChild(node("div", "ctx-sum", c.summary));
  li.appendChild(node("div", c.embedError ? "ctx-meta ctx-warn" : "ctx-meta", storedText(c)));
  return li;
}

function importRow(item: Import) {
  if (!item.error) {
    const li = row(item.name, node("span", "spinner"));
    li.classList.add("pending");
    li.appendChild(node("div", "ctx-meta", item.status));
    return li;
  }
  const dismiss = textButton("Dismiss", item.name, () => {
    imports = imports.filter((i) => i !== item);
    paintContextFiles();
  });
  const li = row(item.name, dismiss);
  li.appendChild(node("div", "ctx-meta ctx-warn", `Not added: ${item.error}.`));
  return li;
}

export function paintContextFiles() {
  const project = state.current;
  if (!project) return;
  const rows = [
    ...(project.contexts || []).map(storedRow),
    ...imports.filter((i) => i.projectId === project.id).map(importRow),
  ];
  el("context-list").replaceChildren(...rows);
}

async function refreshProject(projectId: string, project?: PublicProject | null) {
  const fresh = project || (await window.api.getProject(projectId));
  // The user may have opened another project while the file was read.
  if (fresh && state.current?.id === projectId) state.current = fresh;
  paintContextFiles();
  await onChanged();
}

async function importFile(item: Import, file: File) {
  try {
    const result = await window.api.addContext(item.projectId, await uploadOf(file), (progress) => {
      item.status = statusText(progress);
      paintContextFiles();
    });
    item.error = result.error;
    if (!item.error) imports = imports.filter((i) => i !== item);
    await refreshProject(item.projectId, result.project);
  } catch (e) {
    item.error = (e as Error).message;
    paintContextFiles();
  }
}

/** Import one at a time: each file uses the same local models. */
function addFiles(files: Iterable<File>) {
  if (!state.current) return;
  const projectId: string = state.current.id;
  for (const file of files) {
    const item: Import = { projectId, name: file.name, status: "Waiting…", error: null };
    imports.push(item);
    queue = queue.then(() => importFile(item, file));
  }
  paintContextFiles();
}

async function removeFile(contextId: string) {
  const projectId = state.current.id;
  await window.api.removeContext(projectId, contextId);
  await refreshProject(projectId);
}

function initDrop(zone: UiElement) {
  const highlight = (on: boolean) => zone.classList.toggle("dragging", on);
  zone.ondragover = (e) => {
    e.preventDefault();
    highlight(true);
  };
  zone.ondragleave = (e) => {
    if (!zone.contains(e.relatedTarget as Node | null)) highlight(false);
  };
  zone.ondrop = (e) => {
    e.preventDefault();
    highlight(false);
    addFiles(Array.from(e.dataTransfer?.files || []));
  };
}

/** `changed` runs after a file is added or removed, to refresh project lists. */
export function initContextFiles(changed: () => Promise<void>) {
  onChanged = changed;
  const input = el("file-input");
  el("add-context").onclick = () => input.click();
  input.onchange = () => {
    // Copy first: clearing the input empties its live file list.
    addFiles(Array.from(input.files || []) as File[]);
    input.value = "";
  };
  initDrop(el("ps-panel-context"));
}
