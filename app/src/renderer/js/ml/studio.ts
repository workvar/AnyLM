// The Model studio overview: each step from data to deployment, how far this
// project has got, and what to do next.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Panel, Workspace } from "../dev/panel.js";
import { badge, button, createNotice, row } from "../dev/ui.js";
import { icon } from "../ide/icons.js";
import { jobBar } from "./job-bar.js";
import { recentRuns } from "./studio-recent.js";
import { usageSummary } from "../usage/summary.js";

interface Step {
  panel: string;
  icon: string;
  title: string;
  text: string;
  state: string;
  done: boolean;
  action: string;
}

async function steps(): Promise<Step[]> {
  const [setup, models, datasets, runs, versions] = await Promise.all([
    call("ml.setup", {}), call("ml.models", {}), call("ml.datasets.list", {}), call("ml.runs.list", {}), call("ml.registry.list", {}),
  ]);
  const downloaded = models.filter((m) => m.downloaded).length;
  const running = runs.filter((r) => r.status === "running").length;
  const tested = versions.filter((v) => v.evaluation).length;
  const deployed = versions.filter((v) => v.deployments.length).length;
  const hw = setup.hardware;
  return [
    { panel: "ml-setup", icon: "chip", title: "Set up", text: `${hw.chip}, ${hw.memoryGb} GB. Trains on: ${hw.accelerator}.`,
      state: setup.tools.training ? `${downloaded} base model${downloaded === 1 ? "" : "s"} downloaded` : "Tools not installed", done: setup.tools.training && downloaded > 0, action: "Model setup" },
    { panel: "datasets", icon: "table", title: "Prepare data", text: "Files, this project's chats, or examples written by a local model, split for training and testing.",
      state: `${datasets.length} dataset${datasets.length === 1 ? "" : "s"}`, done: datasets.length > 0, action: "Datasets" },
    { panel: "train", icon: "flame", title: "Train", text: "LoRA, QLoRA, DoRA, full fine-tuning, or a small model from scratch, with checkpoints you can resume.",
      state: running ? `${running} training now` : `${runs.length} run${runs.length === 1 ? "" : "s"}`, done: versions.length > 0, action: "Train a model" },
    { panel: "models", icon: "beaker", title: "Evaluate", text: "Score each version against its base model on held-out examples, and try them side by side.",
      state: `${tested} of ${versions.length} tested`, done: tested > 0, action: "Models" },
    { panel: "deploy", icon: "rocket", title: "Deploy", text: "GGUF export, Ollama, a local OpenAI compatible server, a Docker bundle, or Hugging Face.",
      state: `${deployed} deployed`, done: deployed > 0, action: "Deploy" },
  ];
}

function card(step: Step, index: number, next: boolean, workspace: Workspace): UiElement {
  const c = node("div", `ml-step${step.done ? " done" : ""}${next ? " next" : ""}`);
  const head = node("div", "ml-step-head");
  head.append(icon(step.icon, 20), node("strong", "", `${index + 1}. ${step.title}`), badge(step.done ? "Done" : next ? "Next" : step.state, step.done ? "ok" : next ? "warn" : "plain"));
  c.append(head, node("p", "", step.text), node("p", "dev-muted", step.state), row(button(step.action, null, () => workspace.show(step.panel), next ? "primary small" : "ghost small")));
  return c;
}

async function render(body: UiElement, workspace: Workspace): Promise<() => void> {
  const notice = createNotice();
  const job = jobBar();
  const grid = node("div", "ml-pipeline");
  const list = await steps();
  const next = list.findIndex((s) => !s.done);
  grid.append(...list.map((s, i) => card(s, i, i === next, workspace)));
  body.append(job.root, notice.root, await usageSummary(workspace), grid, await recentRuns(workspace));
  return job.leave;
}

export const studioPanel: Panel = {
  id: "studio",
  className: "ml-panel",
  title: "Model studio",
  help: "Fine-tune, train, evaluate and deploy models for this project, on this computer.",
  render,
};
