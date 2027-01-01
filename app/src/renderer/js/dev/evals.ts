// Model tests: score models and instructions on your own prompts.
import { node } from "../dom.js";
import { state } from "../state.js";
import { call, listItems, onProgress, removeItem } from "./call.js";
import { evalForm } from "./eval-form.js";
import { evalResults } from "./eval-results.js";
import type { Panel } from "./panel.js";
import { button, checkbox, createNotice, empty, row, textarea } from "./ui.js";

async function render(body: UiElement): Promise<void> {
  const notice = createNotice();
  const tests = node("div");
  const results = node("div");
  let chosen: Array<{ id: string; box: UiElement }> = [];

  const load = async () => {
    const saved = await listItems("eval");
    chosen = [];
    tests.replaceChildren(
      ...saved.map((test) => {
        const pick = checkbox(test.name, true);
        chosen.push({ id: test.id, box: pick.box });
        return row(
          pick.root,
          button("Change", notice, () => form.edit(test)),
          button("Delete", notice, async () => {
            await removeItem("eval", test.id);
            await load();
          })
        );
      })
    );
    if (!saved.length) tests.appendChild(empty("No tests yet."));
  };
  const form = evalForm(notice, load);

  const usable = state.models.filter((m) => !/embed/i.test(m));
  const models = usable.map((model) => ({ model, ...checkbox(model, model === state.viewProject.model) }));
  const variantA = textarea("Instructions A (leave empty for none)", "", 2);
  const variantB = textarea("Instructions B (optional, to compare)", "", 2);
  const stop = button("Stop", notice, () => call("evals.stop", {}));
  stop.classList.add("hidden");
  const run = button(
    "Run tests",
    notice,
    async () => {
      const variants: EvalVariant[] = [{ name: "A", instructions: variantA.value }];
      if (variantB.value.trim()) variants.push({ name: "B", instructions: variantB.value });
      const quiet = onProgress("evals", (p) => notice.say(`${p.text} (${(p.done || 0) + 1} of ${p.total})`));
      stop.classList.remove("hidden");
      try {
        const done = await call("evals.run", {
          models: models.filter((m) => m.box.checked).map((m) => m.model),
          variants,
          caseIds: chosen.filter((c) => c.box.checked).map((c) => c.id),
        });
        results.replaceChildren(evalResults(done));
        notice.clear();
      } finally {
        quiet();
        stop.classList.add("hidden");
      }
    },
    "primary small"
  );

  body.append(
    form.root, tests,
    node("h3", "", "Models"),
    ...(models.length ? models.map((m) => m.root) : [empty("No models are installed.")]),
    node("h3", "", "Instructions to compare"), variantA, variantB,
    row(run, stop), notice.root, results
  );
  await load();
  const runs = await listItems("eval-run");
  if (runs.length && !results.firstChild) results.appendChild(evalResults(runs[runs.length - 1]));
}

export const evalsPanel: Panel = {
  id: "evals",
  title: "Model tests",
  keep: true,
  help: "Write questions about your own code with the text a good answer must contain, then score models and instructions on them.",
  render,
};
