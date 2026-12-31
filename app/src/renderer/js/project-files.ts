// The project's Files tab (contents of its on-disk folder) and the in-app
// viewer for MD, PDF, and text files.
import { el, node, qsa } from "./dom.js";
import { state } from "./state.js";
import { relTime } from "./views.js";
import { renderMarkdown } from "./markdown.js";
import { closeWorkspace, initWorkspace, openWorkspace } from "./dev/workspace.js";

function fmtSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// --- Chats/Files/Dev tools tabs inside the project detail view ---
const TAB_VIEWS = { chats: "project-chats", files: "project-files", dev: "project-dev" };

function showDetailTab(tab: string) {
  closeWorkspace();
  for (const x of qsa("#detail-tabs button")) x.classList.toggle("active", x.dataset.tab === tab);
  for (const [id, view] of Object.entries(TAB_VIEWS)) el(view).classList.toggle("hidden", id !== tab);
}

export function initDetailTabs() {
  initWorkspace();
  for (const b of qsa("#detail-tabs button")) {
    b.onclick = () => {
      showDetailTab(b.dataset.tab);
      if (b.dataset.tab === "files") renderProjectFiles();
      if (b.dataset.tab === "dev") openWorkspace();
    };
  }
}

// Reset the detail view to the Chats tab (called when a project opens).
export function resetDetailTabs() {
  showDetailTab("chats");
}

export async function renderProjectFiles() {
  const wrap = el("project-files");
  wrap.innerHTML = "";
  if (!state.viewProject) return;
  const { dir, files } = await window.api.pfilesList(state.viewProject.id);

  const head = node("div", "files-head");
  head.appendChild(node("span", "files-dir", dir || "No folder set for this project."));
  if (dir) {
    const show = node("button", "ghost small", "Show in folder");
    show.onclick = () => window.api.pfilesReveal(state.viewProject.id);
    head.appendChild(show);
  }
  wrap.appendChild(head);

  if (!dir) {
    wrap.appendChild(
      node("div", "grid-empty", "Set a storage folder in Manage to collect this project's files.")
    );
    return;
  }
  if (!files.length) {
    wrap.appendChild(
      node("div", "grid-empty", "No files yet. Exports and the decisions log will appear here.")
    );
    return;
  }

  const table = node("div", "org-table");
  for (const f of files) {
    const row = node("div", "org-row file-row");
    const main = node("div", "org-cell org-who");
    main.appendChild(node("div", "org-who-name", f.name));
    main.appendChild(node("div", "org-who-mail", `${fmtSize(f.size)} · updated ${relTime(f.mtime)}`));
    row.appendChild(main);
    row.onclick = () => openFile(f.name);
    table.appendChild(row);
  }
  wrap.appendChild(table);
}

// --- In-app viewer ---
export function initFileViewer() {
  el("viewer-close").onclick = closeViewer;
  el("file-viewer-modal").onclick = (e) => {
    if ((e.target as UiElement).id === "file-viewer-modal") closeViewer();
  };
}

function closeViewer() {
  el("file-viewer-modal").classList.add("hidden");
  el("viewer-body").innerHTML = ""; // drop the PDF iframe
}

function openFile(name) {
  return openFileViewer(state.viewProject.id, name);
}

// Open the in-app viewer for any project file (also used by chat file cards).
export async function openFileViewer(projectId, name) {
  return showInViewer(await window.api.pfilesRead(projectId, name), {
    kind: "project",
    projectId,
    name,
  });
}

// Same viewer for a file generated outside a project, addressed by folder.
// Without this, a standalone chat could only "Show in folder".
export async function openGeneratedViewer(dir, name) {
  return showInViewer(await window.api.pfilesReadGenerated(dir, name), {
    kind: "generated",
    dir,
    name,
  });
}

async function showInViewer(f, src) {
  if (!f) return;
  el("viewer-title").textContent = f.name;
  const body = el("viewer-body");
  body.innerHTML = "";
  if (f.ext === ".pdf") {
    const frame = document.createElement("iframe");
    frame.src = f.url;
    body.appendChild(frame);
  } else if (f.ext === ".md") {
    const div = node("div", "viewer-md");
    div.innerHTML = renderMarkdown(f.content || "");
    body.appendChild(div);
  } else if (f.ext === ".docx" || f.ext === ".pptx") {
    await renderBinaryPreview(body, src, f.ext);
  } else {
    const pre = document.createElement("pre");
    pre.className = "viewer-pre";
    pre.textContent = f.content || "";
    body.appendChild(pre);
  }
  el("file-viewer-modal").classList.remove("hidden");
}

// docx → converted HTML; pptx → extracted slide text; fallback → hint.
async function renderBinaryPreview(body, src, ext) {
  body.appendChild(node("div", "grid-empty", "Loading preview…"));
  const p =
    src.kind === "generated"
      ? await window.api.pfilesPreviewGenerated(src.dir, src.name)
      : await window.api.pfilesPreview(src.projectId, src.name);
  body.innerHTML = "";
  if (p && p.kind === "html") {
    const div = node("div", "viewer-md");
    div.innerHTML = p.html || "";
    body.appendChild(div);
  } else if (p && p.kind === "slides") {
    for (let i = 0; i < p.slides.length; i++) {
      const slide = node("div", "viewer-slide");
      slide.appendChild(node("div", "viewer-slide-num", `Slide ${i + 1}`));
      const pre = document.createElement("pre");
      pre.className = "viewer-pre";
      pre.textContent = p.slides[i];
      slide.appendChild(pre);
      body.appendChild(slide);
    }
  } else {
    body.appendChild(
      node("div", "grid-empty", `No preview available for ${ext}. Use "Show in folder" to open it.`)
    );
  }
}
