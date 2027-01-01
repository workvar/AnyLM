// Training data: the datasets of this project, and a form to make a new one.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Panel, Workspace } from "../dev/panel.js";
import { button, createNotice, empty, row, table, type Notice } from "../dev/ui.js";
import { datasetForm } from "./dataset-form.js";
import { jobBar } from "./job-bar.js";

const FORMAT_TEXT: Record<DatasetFormat, string> = { chat: "Chat", instruction: "Prompt and reply", text: "Plain text" };

function samples(rows: Array<Record<string, unknown>>): UiElement {
  const pre = node("pre", "dev-pre ml-samples");
  pre.textContent = rows.map((r) => JSON.stringify(r, null, 2)).join("\n\n") || "No examples in this split.";
  return pre;
}

function list(items: DevItem<DatasetRecord>[], notice: Notice, workspace: Workspace, reload: () => Promise<void>): UiElement {
  if (!items.length) return empty("No datasets yet. Make one below from a file, from this project's chats, or with a local model.");
  const detail = node("div");
  const rows = items.map((d) => [
    d.name,
    FORMAT_TEXT[d.format],
    `${d.counts.train} / ${d.counts.valid} / ${d.counts.test}`,
    `about ${d.stats.estTokens.toLocaleString()}`,
    d.source,
    row(
      button("Examples", notice, async () => {
        detail.replaceChildren(node("h3", "", `${d.name}: first training examples`), samples(await call("ml.datasets.sample", { id: d.id, split: "train" })));
      }),
      button("Train on it", notice, () => workspace.show("train", { datasetId: d.id })),
      button("Delete", notice, async () => {
        if (!confirm(`Delete the dataset "${d.name}" and its files?`)) return;
        await call("ml.datasets.remove", { id: d.id });
        await reload();
      })
    ),
  ]);
  const root = node("div");
  root.append(table(["Name", "Format", "Train / valid / test", "Tokens", "From", ""], rows), detail);
  return root;
}

async function render(body: UiElement, workspace: Workspace): Promise<() => void> {
  const notice = createNotice();
  const shown = node("div");
  const job = jobBar(["synthesize"]);
  const reload = async () => {
    shown.replaceChildren(list(await call("ml.datasets.list", {}), notice, workspace, reload));
  };
  body.append(job.root, notice.root, node("h3", "", "Datasets"), shown, datasetForm(notice, reload));
  await reload();
  return job.leave;
}

export const datasetsPanel: Panel = {
  id: "datasets",
  className: "ml-panel",
  title: "Datasets",
  help: "Turn files, chats or generated examples into train, validation and test splits.",
  keep: true,
  render,
};
