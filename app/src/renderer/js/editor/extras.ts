// The overview at the right of the text, and lines that show indentation.
import type { Extension } from "@codemirror/state";
import { indentationMarkers } from "@replit/codemirror-indentation-markers";
import { showMinimap } from "@replit/codemirror-minimap";

/** Very long files skip the overview, which draws every line. */
const MAX_LINES = 5000;

export function editorExtras(): Extension[] {
  const guide = "var(--ide-guide)";
  const active = "var(--ide-guide-active)";
  return [
    indentationMarkers({
      thickness: 1,
      hideFirstIndent: false,
      colors: { light: guide, dark: guide, activeLight: active, activeDark: active },
    }),
    showMinimap.compute(["doc"], (state) =>
      state.doc.lines > MAX_LINES
        ? null
        : { create: () => ({ dom: document.createElement("div") }), displayText: "blocks", showOverlay: "mouse-over" }
    ),
  ];
}
