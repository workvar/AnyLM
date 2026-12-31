// Editor colours. They come from CSS variables, so themes switch at once.
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

const colors = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.self], color: "var(--syn-keyword)" },
  { tag: [t.controlKeyword, t.moduleKeyword], color: "var(--syn-control)" },
  { tag: [t.string, t.special(t.string), t.attributeValue], color: "var(--syn-string)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--syn-number)" },
  { tag: [t.regexp, t.escape], color: "var(--syn-regexp)" },
  { tag: [t.comment, t.meta], color: "var(--syn-comment)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], color: "var(--syn-function)" },
  { tag: [t.typeName, t.className, t.namespace], color: "var(--syn-type)" },
  { tag: [t.propertyName, t.attributeName, t.definition(t.variableName)], color: "var(--syn-property)" },
  { tag: [t.tagName, t.angleBracket], color: "var(--syn-tag)" },
  { tag: t.heading, color: "var(--syn-keyword)", fontWeight: "600" },
  { tag: [t.link, t.url], color: "var(--syn-string)", textDecoration: "underline" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strong, fontWeight: "600" },
  { tag: t.inserted, color: "var(--ok)" },
  { tag: t.deleted, color: "var(--danger)" },
  { tag: t.invalid, color: "var(--danger)" },
]);

const look = EditorView.theme({
  "&": { height: "100%", color: "var(--text)", backgroundColor: "var(--ide-editor)", fontSize: "var(--editor-size)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.5" },
  ".cm-content": { caretColor: "var(--text)" },
  ".cm-cursor": { borderLeft: "2px solid var(--text)" },
  ".cm-gutters": { backgroundColor: "var(--ide-editor)", color: "var(--ide-line-number)", border: "none" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 8px 0 6px", minWidth: "44px" },
  ".cm-activeLine": { backgroundColor: "transparent" },
  "&.cm-focused .cm-activeLine": {
    boxShadow: "inset 0 1px var(--ide-active-line), inset 0 -1px var(--ide-active-line)",
  },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--text)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": {
    backgroundColor: "var(--ide-selection) !important",
  },
  ".cm-selectionMatch": { backgroundColor: "var(--ide-match)" },
  ".cm-searchMatch": { backgroundColor: "var(--ide-find)" },
  ".cm-matchingBracket": {
    backgroundColor: "transparent !important",
    outline: "1px solid var(--ide-line-number)",
  },
  ".cm-foldPlaceholder": { background: "var(--panel-2)", border: "none", color: "var(--muted)" },
  ".cm-panels": { backgroundColor: "var(--ide-side)", color: "var(--text)" },
  ".cm-minimap-gutter": { backgroundColor: "var(--ide-editor)", borderLeft: "none" },
  ".cm-foldGutter .cm-gutterElement": { color: "var(--ide-icon)", padding: "0 4px" },
  ".cm-tooltip": { backgroundColor: "var(--panel)", border: "1px solid var(--border)" },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
    backgroundColor: "var(--selected)",
    color: "var(--text)",
  },
});

export const theme = [look, syntaxHighlighting(colors)];
