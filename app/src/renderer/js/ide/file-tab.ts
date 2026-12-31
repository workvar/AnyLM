// Opens a project file in an editor tab, saves it, and keeps it fresh.
import { node } from "../dom.js";
import { createEditor, type EditorHandle } from "../editor/codemirror.js";
import { state } from "../state.js";
import { button } from "../dev/ui.js";
import { breadcrumbs } from "./breadcrumbs.js";
import { filesChanged, showInTree } from "./events.js";
import { paintCursor, paintFileInfo } from "./status-bar.js";
import { activate, addTab, closeTab, findTab, paintTabs, type Tab } from "./tabs.js";

interface FileTab extends Tab {
  path: string;
  editor: EditorHandle;
  /** Read the file again, unless you have changes of your own in it. */
  refresh(): Promise<void>;
}

const tabId = (path: string) => `file:${path}`;
const plain = (text: string) => text.replace(/\r\n/g, "\n");

export const fileTab = (path: string) => findTab(tabId(path)) as FileTab | null;
export const isFileTab = (tab: Tab | null): tab is FileTab => !!tab && tab.id.startsWith("file:");

function authorNote(author: LineAuthor, openEdit: (id: string) => void, close: () => void): UiElement {
  const when = new Date(author.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const words = node("div", "ed-note-text");
  words.append(
    node("strong", "", author.model || "Unknown model"),
    ` wrote this on ${when}. `,
    node("span", "dev-muted", author.prompt ? `Asked: ${author.prompt}` : "The request was not recorded.")
  );
  const note = node("div", "ed-note");
  note.append(words, button("See the edit", null, () => openEdit(author.editId)), button("Close", null, close));
  return note;
}

async function create(path: string, openEdit: (id: string) => void): Promise<FileTab> {
  // Kept, because you may switch project before a call finishes.
  const project = state.viewProject.id;
  const read = () => window.api.dev("files.read", project, { path });
  let file = await read();
  let shown = plain(file.text);

  const host = node("div", "ed-file");
  const slot = node("div", "ed-notes");
  const area = node("div", "ed-area");
  host.append(breadcrumbs(path, showInTree), slot, area);
  const clear = () => slot.replaceChildren();
  let at: [number, number] = [1, 1];

  const setDirty = (dirty: boolean) => {
    if (!!tab.dirty === dirty) return;
    tab.dirty = dirty;
    paintTabs();
  };
  const editor = createEditor({
    parent: area,
    path,
    text: shown,
    onChange: () => setDirty(editor.text() !== shown),
    onCursor: (line, column) => {
      at = [line, column];
      paintCursor(line, column);
    },
    onAuthor: (author) => slot.replaceChildren(authorNote(author, openEdit, clear)),
  });
  editor.mark(file);

  const take = (next: DevFile) => {
    file = next;
    shown = plain(next.text);
    if (editor.text() !== shown) editor.load(shown);
    editor.mark(next);
    setDirty(false);
    clear();
  };
  const askAboutConflict = () => {
    const note = node("div", "ed-note warn");
    note.append(
      node("div", "ed-note-text", "This file changed on disk while you were editing it."),
      button("Use the version on disk", null, async () => take(await read())),
      button("Save mine over it", null, () => save(null))
    );
    slot.replaceChildren(note);
  };
  const write = async (opened: string | null) => {
    const text = editor.text();
    const written = file.text.includes("\r\n") ? text.replace(/\n/g, "\r\n") : text;
    try {
      const { saved } = await window.api.dev("files.save", project, { path, text: written, opened });
      if (!saved) return askAboutConflict();
    } catch (e) {
      const note = node("div", "ed-note warn");
      note.append(node("div", "ed-note-text", `Not saved: ${(e as Error).message}`), button("Close", null, clear));
      slot.replaceChildren(note);
      return;
    }
    file = { ...file, text: written };
    shown = text;
    setDirty(editor.text() !== shown);
    clear();
    filesChanged();
  };

  // One save at a time: the second compares with what the first wrote.
  let saving: Promise<void> = Promise.resolve();
  const save = (opened?: null) => (saving = saving.then(() => write(opened === null ? null : file.text)));

  const tab: FileTab = {
    id: tabId(path),
    title: path.split("/").pop()!,
    hint: path,
    icon: { path },
    host,
    path,
    editor,
    onShow: () => {
      paintFileInfo({ language: editor.language, indent: editor.indent, crlf: file.text.includes("\r\n") });
      paintCursor(...at);
    },
    onFind: () => editor.find(),
    onSave: () => (tab.dirty ? save() : undefined),
    beforeClose: () => !tab.dirty || confirm(`Close ${path} without saving your changes?`),
    onClose: () => editor.destroy(),
    refresh: async () => {
      if (tab.dirty) return;
      const next = await read().catch(() => null);
      // Typing may have started while the file was being read.
      if (!next || tab.dirty) return;
      if (next.text !== file.text) take(next);
      else editor.mark(next);
    },
  };
  return tab;
}

const opening = new Map<string, Promise<FileTab>>();

export async function openFile(path: string, line: number | undefined, openEdit: (id: string) => void): Promise<void> {
  const project = state.viewProject.id;
  let tab = fileTab(path);
  if (!tab) {
    // A double click must not open the file twice.
    const key = `${project}:${path}`;
    if (!opening.has(key)) opening.set(key, create(path, openEdit).finally(() => opening.delete(key)));
    const made = await opening.get(key)!;
    if (state.viewProject?.id !== project) return;
    tab = fileTab(path);
    if (!tab) addTab((tab = made));
  }
  activate(tab.id);
  if (line) tab.editor.goTo(line);
  else tab.editor.focus();
}

/** Close tabs of a file or folder that was moved or deleted. */
export function forgetFile(path: string, tabs: Tab[]): void {
  for (const tab of tabs) {
    if (!isFileTab(tab) || (tab.path !== path && !tab.path.startsWith(`${path}/`))) continue;
    tab.dirty = false;
    closeTab(tab.id);
  }
}
