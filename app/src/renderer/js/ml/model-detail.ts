// One model version: its facts, a test against its base model, a playground
// and notes.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Workspace } from "../dev/panel.js";
import { button, field, input, row, textarea, type Notice } from "../dev/ui.js";
import { facts } from "./facts.js";
import { evaluationView } from "./evaluation.js";
import { methodName } from "./format.js";
import { playground } from "./playground.js";

export async function modelDetail(id: string, notice: Notice, workspace: Workspace, onChange: () => Promise<void>) {
  const root = node("div", "ml-model");
  const find = async () => (await call("ml.registry.list", {})).find((v) => v.id === id);
  let version = await find();
  if (!version) throw new Error("that model is gone");
  const result = node("div");
  const name = input("Name", version.name);
  const notes = textarea("What changed, what to try next", version.notes, 3, "Notes");
  const samples = input("20", "20", "Examples to test");
  samples.type = "number";

  const paintResult = () => result.replaceChildren(version.evaluation ? evaluationView(version.evaluation) : node("p", "dev-muted", "Not tested yet."));
  const test = button("Test against the base model", notice, async () => {
    version = await call("ml.evaluate", { id, samples: Math.max(1, Number(samples.value) || 20), maxTokens: 200 });
    paintResult();
    await onChange();
  }, "primary small");
  const save = button("Save", notice, async () => {
    version = await call("ml.registry.update", { id, name: name.value, notes: notes.value });
    notice.say("Saved.");
    await onChange();
  });
  const remove = button("Delete version", notice, async () => {
    if (!confirm(`Delete ${version.name} v${version.version} from the list? Its files stay in the run folder.`)) return;
    await call("ml.registry.remove", { id });
    root.remove();
    await onChange();
  });

  root.append(
    node("h3", "", `${version.name} v${version.version}`),
    facts([
      ["Base model", version.baseName],
      ["Method", `${methodName(version.method)}, ${version.kind === "adapter" ? "saved as an adapter" : "saved as a full model"}`],
      ["Dataset", version.datasetName],
      ["Files", version.path],
    ]),
    row(test, field("Examples to test", samples), button("Deploy", notice, () => workspace.show("deploy", id))),
    result,
    playground(version, notice),
    node("h3", "", "Name and notes"),
    field("Name", name),
    field("Notes", notes),
    row(save, remove)
  );
  paintResult();
  return { root, leave: () => undefined };
}
