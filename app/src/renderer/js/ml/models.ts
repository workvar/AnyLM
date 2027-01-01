// The model registry: every trained version, how it scored, and where it went.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Panel, Workspace } from "../dev/panel.js";
import { badge, createNotice, empty, link, shortDate, table } from "../dev/ui.js";
import { loss, methodName } from "./format.js";
import { jobBar } from "./job-bar.js";
import { modelDetail } from "./model-detail.js";

async function render(body: UiElement, workspace: Workspace, target?: string): Promise<() => void> {
  const notice = createNotice();
  const listHost = node("div");
  const detailHost = node("div");
  const job = jobBar(["evaluate", "generate", "merge", "export"]);
  let leave: (() => void) | null = null;

  const open = async (id: string) => {
    leave?.();
    const d = await modelDetail(id, notice, workspace, paint);
    leave = d.leave;
    detailHost.replaceChildren(d.root);
  };
  async function paint() {
    const versions = await call("ml.registry.list", {});
    if (!versions.length) {
      listHost.replaceChildren(empty("No trained models yet. A model appears here when a training run finishes."));
      return;
    }
    listHost.replaceChildren(table(["Model", "Base", "Method", "Dataset", "Test loss, base to tuned", "Deployed", "Made"], versions.map((v) => [
      link(`${v.name} v${v.version}`, () => void open(v.id).catch((e) => notice.fail(e))),
      v.baseName,
      methodName(v.method),
      v.datasetName,
      v.evaluation ? `${Number.isNaN(v.evaluation.base.loss) ? "none" : loss(v.evaluation.base.loss)} to ${loss(v.evaluation.tuned.loss)}` : badge("Not tested", "warn"),
      v.deployments.length ? v.deployments.map((d) => d.kind).join(", ") : "",
      shortDate(v.createdAt),
    ])));
  }
  body.append(job.root, notice.root, listHost, detailHost);
  await paint();
  if (target) await open(target);
  return () => {
    job.leave();
    leave?.();
  };
}

export const modelsPanel: Panel = {
  id: "models",
  className: "ml-panel",
  title: "Models",
  help: "Every trained version: test it against its base model, try it and keep notes.",
  render,
};
