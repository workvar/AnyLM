// Stack trace reader: paste an error, jump to the line that failed.
import { node } from "../dom.js";
import { draftChat } from "./ask-ai.js";
import { call } from "./call.js";
import type { Panel, Workspace } from "./panel.js";
import { button, createNotice, empty, link, row, textarea } from "./ui.js";

function paint(host: UiElement, text: string, { message, frames }: TraceResult, workspace: Workspace): void {
  host.innerHTML = "";
  if (!frames.length) {
    host.appendChild(empty("No file and line numbers were found in that text."));
    return;
  }
  if (message) host.appendChild(node("div", "dev-message", message));
  const first = frames.find((frame) => frame.path);
  if (first) {
    host.appendChild(
      row(
        button(
          `Go to ${first.path}, line ${first.line}`,
          null,
          () => workspace.show("files", { path: first.path, line: first.line }),
          "primary small"
        ),
        button("Ask AI to fix it", null, () =>
          draftChat({
            title: "Fix an error",
            prompt: `This error happens in the project. Find the cause and fix it.\n\n\`\`\`\n${text.trim()}\n\`\`\``,
          })
        )
      )
    );
  }
  const list = node("div", "dev-frames");
  for (const frame of frames) {
    const item = node("div", `dev-frame${frame.path ? "" : " outside"}`);
    const place = `${frame.path || frame.file}, line ${frame.line}`;
    item.append(
      frame.path
        ? link(place, () => workspace.show("files", { path: frame.path, line: frame.line }))
        : node("span", "", place),
      node("span", "dev-muted", frame.label)
    );
    list.appendChild(item);
  }
  host.appendChild(list);
}

export const tracePanel: Panel = {
  id: "trace",
  title: "Stack trace",
  keep: true,
  help: "Paste an error from JavaScript, Python, Java, C#, Go, Rust or Ruby to jump to the failing line.",
  render(body, workspace) {
    const notice = createNotice();
    const text = textarea("Paste the error and its stack trace", "", 8);
    const result = node("div");
    const read = button(
      "Read it",
      notice,
      async () => paint(result, text.value, await call("trace.parse", { text: text.value }), workspace),
      "primary small"
    );
    body.append(text, row(read), notice.root, result);
  },
};
