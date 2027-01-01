// Start a training run: pick a base model, a dataset and a method.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Panel, Workspace } from "../dev/panel.js";
import { badge, button, createNotice, empty, field, input, row, select } from "../dev/ui.js";
import { METHOD_HELP, METHODS } from "./format.js";
import { trainFields } from "./train-fields.js";

const FIT_TONE: Record<CheckLevel, "ok" | "warn" | "fail"> = { ok: "ok", warn: "warn", fail: "fail" };

async function render(body: UiElement, workspace: Workspace, target?: { datasetId?: string }): Promise<void> {
  const notice = createNotice();
  const [setup, models, datasets] = await Promise.all([call("ml.setup", {}), call("ml.models", {}), call("ml.datasets.list", {})]);
  const ready = models.filter((m) => m.downloaded);
  const missing: UiElement[] = [];
  if (!setup.tools.training) missing.push(row(node("span", "", "The training tools are not installed yet."), button("Open model setup", null, () => workspace.show("ml-setup"))));
  if (!ready.length) missing.push(row(node("span", "", "Download a base model first."), button("Open model setup", null, () => workspace.show("ml-setup"))));
  if (!datasets.length) missing.push(row(node("span", "", "Make a dataset first."), button("Open datasets", null, () => workspace.show("datasets"))));
  if (missing.length) {
    body.append(empty("A few things are needed before training."), ...missing);
    return;
  }

  const name = input("support-bot", "", "Run name");
  const base = select("Base model", ready.map((m) => [m.id, `${m.name}${m.params ? ` (${m.params}B)` : ""}`]));
  const dataset = select("Dataset", datasets.map((d) => [d.id, `${d.name} (${d.counts.train} examples)`]), target?.datasetId);
  const methods = METHODS.filter(([id]) => id !== "qlora" || setup.hardware.qlora);
  const method = select("Method", methods, "lora");
  const help = node("p", "dev-muted");
  const fit = node("div", "ml-fit");
  const settings = trainFields();

  const paint = async () => {
    const m = method.value as TrainMethod;
    help.textContent = METHOD_HELP[m];
    settings.forMethod(m);
    const f = await call("ml.models.fit", { base: base.value, method: m }).catch(() => null);
    fit.replaceChildren(f ? badge(f.text, FIT_TONE[f.level]) : node("span"));
  };
  method.onchange = base.onchange = () => void paint();
  await paint();

  const start = button("Start training", notice, async () => {
    const chosen = datasets.find((d) => d.id === dataset.value)!;
    const run = await call("ml.runs.start", {
      settings: {
        ...settings.value(),
        name: name.value.trim() || `${chosen.name} ${new Date().toLocaleDateString()}`,
        base: base.value,
        datasetId: dataset.value,
        method: method.value as TrainMethod,
      },
    });
    workspace.show("runs", run.id);
  }, "primary");

  body.append(
    notice.root,
    row(field("Run name", name), field("Base model", base)),
    row(field("Dataset", dataset), field("Method", method)),
    help,
    fit,
    settings.root,
    row(start)
  );
}

export const trainPanel: Panel = {
  id: "train",
  className: "ml-panel",
  title: "Train a model",
  help: "Fine-tune a base model on a dataset, or train a small one from scratch.",
  keep: true,
  render,
};
