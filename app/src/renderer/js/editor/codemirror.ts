// The code editor itself. scripts/bundle-editor.js bundles this file with
// CodeMirror, so other modules import only the functions below.
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, foldGutter, foldKeymap, indentOnInput, indentUnit } from "@codemirror/language";
import { highlightSelectionMatches, openSearchPanel, search, searchKeymap } from "@codemirror/search";
import { EditorState, Transaction } from "@codemirror/state";
import {
  crosshairCursor, drawSelection, dropCursor, EditorView, highlightActiveLine, highlightActiveLineGutter,
  highlightSpecialChars, keymap, lineNumbers, rectangularSelection,
} from "@codemirror/view";
import { editorExtras } from "./extras.js";
import { findPanel } from "./find-panel.js";
import { languageFor } from "./languages.js";
import { markGutters, setMarks, type Marks } from "./marks.js";
import { theme } from "./theme.js";

export interface EditorOptions {
  parent: HTMLElement;
  path: string;
  text: string;
  onChange(): void;
  onCursor(line: number, column: number): void;
  onAuthor(author: LineAuthor): void;
}

export interface EditorHandle {
  language: string;
  /** One step of indentation in this file. */
  indent: string;
  text(): string;
  /** Replace the text with what is on disk, keeping the cursor nearby. */
  load(text: string): void;
  mark(marks: Marks): void;
  goTo(line: number): void;
  selection(): string;
  focus(): void;
  find(): void;
  destroy(): void;
}

/** Tabs, or how many spaces, judged from the first indented lines. */
function indentOf(text: string): string {
  const first = /^(\t+| {2,8})\S/m.exec(text.slice(0, 20_000))?.[1] || "  ";
  return first[0] === "\t" ? "\t" : first.length >= 4 ? "    " : "  ";
}

export function createEditor(options: EditorOptions): EditorHandle {
  const language = languageFor(options.path);
  const indent = indentOf(options.text);
  const view = new EditorView({
    parent: options.parent,
    state: EditorState.create({
      doc: options.text,
      extensions: [
        markGutters(options.onAuthor),
        lineNumbers(),
        foldGutter(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        highlightSpecialChars(),
        highlightSelectionMatches(),
        history(),
        drawSelection(),
        dropCursor(),
        rectangularSelection(),
        crosshairCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentUnit.of(indent),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion(),
        search({ createPanel: findPanel }),
        keymap.of([
          ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap,
          ...foldKeymap, ...completionKeymap, indentWithTab,
        ]),
        language.extension,
        editorExtras(),
        theme,
        EditorView.contentAttributes.of({ "aria-label": options.path, spellcheck: "false" }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) options.onChange();
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            options.onCursor(line.number, head - line.from + 1);
          }
        }),
      ],
    }),
  });
  return {
    language: language.name,
    indent,
    text: () => view.state.doc.toString(),
    load(text) {
      const head = Math.min(view.state.selection.main.head, text.length);
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: text },
        selection: { anchor: head },
        annotations: Transaction.addToHistory.of(false),
      });
    },
    mark: (marks) => view.dispatch({ effects: setMarks.of(marks) }),
    goTo(number) {
      const line = view.state.doc.line(Math.min(Math.max(number, 1), view.state.doc.lines));
      view.dispatch({
        selection: { anchor: line.from },
        effects: EditorView.scrollIntoView(line.from, { y: "center" }),
      });
      view.focus();
    },
    selection: () => view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to),
    focus: () => view.focus(),
    find: () => openSearchPanel(view),
    destroy: () => view.destroy(),
  };
}
