// One training run: its live loss chart, progress, checkpoints and result.
import { node } from "../dom.js";
import { call, projectId } from "../dev/call.js";
import type { Workspace } from "../dev/panel.js";
import { badge, button, row, type Notice } from "../dev/ui.js";
import { facts } from "./facts.js";
import { onMl } from "./events.js";
import { count, elapsed, loss, methodName, STATUS_TEXT, STATUS_TONE } from "./format.js";
import { lossChart } from "./loss-chart.js";

function runFacts(run: TrainRun): UiElement {
  const s = run.settings;
  return facts([
    ["Base model", s.base.replace(/^local:/, "")],
    ["Method", `${methodName(s.method)} on ${run.device || run.backend}`],
    ["Parameters trained", run.trainable ? `${count(run.trainable)} of ${count(run.parameters)}` : ""],
    ["Examples", run.examples ? String(run.examples) : ""],
    ["Settings", `batch ${s.batchSize}, learning rate ${s.learningRate}, ${s.schedule}${s.method === "full" || s.method === "scratch" ? "" : `, rank ${s.loraRank}`}`],
    ["Time", elapsed(run.startedAt, run.finishedAt)],
  ]);
}

export async function runDetail(id: string, notice: Notice, workspace: Workspace, onChange: () => void) {
  const root = node("div", "ml-run");
  const head = node("div", "ml-run-head");
  const bar = node("progress", "ml-progress");
  const info = node("div");
  const actions = node("div");
  const chart = lossChart();
  let run = (await call("ml.runs.list", {})).find((r) => r.id === id);
  if (!run) throw new Error("that run is gone");

  const paint = () => {
    head.replaceChildren(node("h3", "", run.settings.name), badge(STATUS_TEXT[run.status], STATUS_TONE[run.status]), node("span", "dev-muted", `Step ${run.step} of ${run.total || run.settings.iters}`));
    bar.setAttribute("max", String(run.total || run.settings.iters));
    bar.setAttribute("value", String(run.step));
    info.replaceChildren(runFacts(run));
    if (run.error) info.prepend(node("pre", "dev-pre ml-error", run.error));
    const live = run.status === "running" || run.status === "stopping";
    const last = run.checkpoints[run.checkpoints.length - 1];
    actions.replaceChildren(row(
      live ? button(run.status === "stopping" ? "Stopping..." : "Stop and save", notice, () => call("ml.runs.stop", { id })) : null,
      !live && run.status !== "done" && last
        ? button(`Resume from step ${last.step}`, notice, async () => {
            await call("ml.runs.resume", { id });
            onChange();
          }, "primary small")
        : null,
      run.modelId ? button("Evaluate and compare", notice, () => workspace.show("models", run.modelId), "primary small") : null,
      run.modelId ? button("Deploy", notice, () => workspace.show("deploy", run.modelId)) : null,
      !live ? button("Delete run", notice, async () => {
        if (!confirm(`Delete the run "${run.settings.name}" and its checkpoints?`)) return;
        await call("ml.runs.remove", { id });
        root.remove();
        onChange();
      }) : null
    ));
  };
  root.append(head, bar, chart.root, actions, info);
  paint();
  chart.set(await call("ml.runs.metrics", { id }));
  const stop = onMl((e) => {
    if (e.projectId !== projectId() || e.run?.id !== id) return;
    run = e.run;
    if (e.metric) chart.add(e.metric);
    paint();
  });
  return {
    root,
    leave: () => {
      stop();
      chart.stop();
    },
  };
}
