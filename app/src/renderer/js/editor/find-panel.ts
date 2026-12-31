// The find and replace box in the corner of the editor.
import {
  closeSearchPanel, findNext, findPrevious, getSearchQuery, replaceAll, replaceNext, SearchQuery, setSearchQuery,
} from "@codemirror/search";
import type { EditorView, Panel, ViewUpdate } from "@codemirror/view";

/** Counting stops here, so a common letter in a long file stays quick. */
const MAX_COUNTED = 1000;

function iconButton(name: string, title: string, run: () => unknown): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "bar-btn";
  b.title = title;
  b.setAttribute("aria-label", title);
  b.innerHTML = `<span class="codicon codicon-${name}" aria-hidden="true"></span>`; // fixed names from this file
  b.onclick = () => void run();
  return b;
}

function textField(placeholder: string): HTMLInputElement {
  const field = document.createElement("input");
  field.type = "text";
  field.placeholder = placeholder;
  field.spellcheck = false;
  field.setAttribute("aria-label", placeholder);
  return field;
}

function line(...parts: Node[]): HTMLElement {
  const row = document.createElement("div");
  row.className = "find-row";
  row.append(...parts);
  return row;
}

/** "3 of 12", judged from the selected match. */
function countText(view: EditorView, query: SearchQuery): string {
  if (!query.search) return "";
  if (!query.valid) return "Not valid";
  const { from, to } = view.state.selection.main;
  let total = 0;
  let at = 0;
  const cursor = query.getCursor(view.state);
  for (let next = cursor.next(); !next.done && total < MAX_COUNTED; next = cursor.next()) {
    total++;
    if (next.value.from === from && next.value.to === to) at = total;
  }
  if (!total) return "No results";
  return `${at || "?"} of ${total === MAX_COUNTED ? `${total}+` : total}`;
}

export function findPanel(view: EditorView): Panel {
  const start = getSearchQuery(view.state);
  const options = { caseSensitive: start.caseSensitive, wholeWord: start.wholeWord, regexp: start.regexp };
  const find = textField("Find");
  const replace = textField("Replace");
  find.value = start.search;
  replace.value = start.replace;
  find.setAttribute("main-field", "true");
  const count = document.createElement("span");
  count.className = "find-count";
  count.setAttribute("role", "status");

  const paintCount = () => (count.textContent = countText(view, getSearchQuery(view.state)));
  const commit = () => {
    const query = new SearchQuery({ search: find.value, replace: replace.value, ...options });
    if (!query.eq(getSearchQuery(view.state))) view.dispatch({ effects: setSearchQuery.of(query) });
  };
  const toggle = (key: keyof typeof options, name: string, title: string) => {
    const b = iconButton(name, title, () => {
      options[key] = !options[key];
      b.setAttribute("aria-pressed", String(options[key]));
      commit();
    });
    b.setAttribute("aria-pressed", String(options[key]));
    return b;
  };
  const box = document.createElement("div");
  box.className = "search-box";
  box.append(
    find,
    toggle("caseSensitive", "case-sensitive", "Match case"),
    toggle("wholeWord", "whole-word", "Match whole word"),
    toggle("regexp", "regex", "Use a regular expression")
  );

  find.oninput = commit;
  replace.oninput = commit;
  find.onkeydown = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    (e.shiftKey ? findPrevious : findNext)(view);
  };
  replace.onkeydown = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    replaceNext(view);
  };

  const dom = document.createElement("div");
  dom.className = "find-panel";
  dom.onkeydown = (e) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    closeSearchPanel(view);
    view.focus();
  };
  dom.append(
    line(
      box,
      count,
      iconButton("arrow-up", "Previous match (Shift+Enter)", () => findPrevious(view)),
      iconButton("arrow-down", "Next match (Enter)", () => findNext(view)),
      iconButton("close", "Close (Escape)", () => (closeSearchPanel(view), view.focus()))
    ),
    line(
      replace,
      iconButton("replace", "Replace (Enter)", () => replaceNext(view)),
      iconButton("replace-all", "Replace all", () => replaceAll(view))
    )
  );
  return {
    dom,
    top: true,
    mount: () => {
      find.select();
      paintCount();
    },
    update: (update: ViewUpdate) => {
      const query = getSearchQuery(update.state);
      // Opening the box again fills in the selected text.
      if (query.search !== find.value) find.value = query.search;
      if (update.docChanged || update.selectionSet || !query.eq(getSearchQuery(update.startState))) paintCount();
    },
  };
}
