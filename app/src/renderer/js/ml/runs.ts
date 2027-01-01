// Training runs of this project, newest first, and the one you opened.
import { node } from "../dom.js";
import { call, projectId } from "../dev/call.js";
import type { Panel, Workspace } from "../dev/panel.js";
import { badge, button, createNotice, empty, link, row, shortDate, table } from "../dev/ui.js";
import { onMl } from "./events.js";
import { count, elapsed, loss, methodName, STATUS_TEXT, STATUS_TONE } from "./format.js";
import { runDetail } from "./run-detail.js";

async function render(body: UiElement, workspace: Workspace, target?: string): Promise<() => void> {
  const notice = createNotice();
  const listHost = node("div");
  const detailHost = node("div");
  let detail: { id: string; leave: () => void } | null = null;

  const open = async (id: string) => {
    detail?.leave();
    const d = await runDetail(id, notice, workspace, () => paintList());
    detail = { id, leave: d.leave };
    detailHost.replaceChildren(d.root);
  };
  const paintList = async () => {
    const runs = (await call("ml.runs.list", {})).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    if (!runs.length) {
      listHost.replaceChildren(empty("No training runs yet."), row(button("Train a model", null, () => workspace.show("train"), "primary small")));
      return;
    }
    const rows = runs.map((r) => [
      link(r.settings.name, () => void open(r.id).catch((e) => notice.fail(e))),
      badge(STATUS_TEXT[r.status], STATUS_TONE[r.status]),
      methodName(r.settings.method),
      `${r.step} / ${r.total || r.settings.iters}`,
      loss(r.lastLoss),
      loss(r.bestValLoss),
      r.trainable ? count(r.trainable) : "",
      `${shortDate(r.startedAt)}, ${elapsed(r.startedAt, r.finishedAt)}`,
    ]);
    listHost.replaceChildren(table(["Run", "State", "Method", "Step", "Loss", "Best validation", "Trained parameters", "Started"], rows));
  };

  body.append(notice.root, listHost, detailHost);
  await paintList();
  if (target) await open(target);
  // Repaint the list when a run changes state, not on every step.
  const states = new Map<string, RunStatus>();
  const stop = onMl((e) => {
    if (!e.run || e.projectId !== projectId()) return;
    if (states.get(e.run.id) !== e.run.status) void paintList();
    states.set(e.run.id, e.run.status);
  });
  return () => {
    stop();
    detail?.leave();
  };
}

export const runsPanel: Panel = {
  id: "runs",
  className: "ml-panel",
  title: "Training runs",
  help: "Follow training live, stop it, resume it from a checkpoint and compare runs.",
  render,
};
