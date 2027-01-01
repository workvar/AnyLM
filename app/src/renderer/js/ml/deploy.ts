// Prepare a trained model for use: GGUF export, Ollama, a local server, a
// Docker bundle and Hugging Face.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Panel, Workspace } from "../dev/panel.js";
import { button, createNotice, empty, field, row, select, shortDate, table } from "../dev/ui.js";
import { exportSection, ollamaSection, serverSection } from "./deploy-local.js";
import { bundleSection, hubSection } from "./deploy-ship.js";
import { jobBar } from "./job-bar.js";

const KIND_TEXT: Record<MlDeployment["kind"], string> = { ollama: "Ollama", bundle: "Docker bundle", server: "Local server", hub: "Hugging Face" };

function history(version: MlModelVersion): UiElement {
  if (!version.deployments.length) return node("p", "dev-muted", "Not deployed anywhere yet.");
  return table(["Where", "Target", "When"], version.deployments.map((d) => [KIND_TEXT[d.kind], d.target, shortDate(d.at)]));
}

async function render(body: UiElement, workspace: Workspace, target?: string): Promise<() => void> {
  const notice = createNotice();
  const job = jobBar(["merge", "export", "deploy"]);
  const versions = await call("ml.registry.list", {});
  if (!versions.length) {
    body.append(empty("Train a model first. Finished runs appear here."), row(button("Train a model", null, () => workspace.show("train"), "primary small")));
    return job.leave;
  }
  const pick = select("Model", versions.map((v) => [v.id, `${v.name} v${v.version} (${v.baseName})`]), target);
  const host = node("div");
  const paint = async () => {
    const version = (await call("ml.registry.list", {})).find((v) => v.id === pick.value)!;
    const changed = async () => {
      await paint();
    };
    const ctx = { version, notice, changed, workspace };
    host.replaceChildren(
      exportSection(ctx),
      ollamaSection(ctx),
      await serverSection(ctx),
      bundleSection(ctx),
      hubSection(ctx),
      node("h3", "", "Where it went"),
      history(version)
    );
  };
  pick.onchange = () => void paint().catch((e) => notice.fail(e));
  body.append(job.root, notice.root, field("Model to deploy", pick), host);
  await paint();
  return job.leave;
}

export const deployPanel: Panel = {
  id: "deploy",
  className: "ml-panel",
  title: "Deploy",
  help: "Export to GGUF, run it in Ollama or a local server, bundle it for Docker, or share it on Hugging Face.",
  render,
};
