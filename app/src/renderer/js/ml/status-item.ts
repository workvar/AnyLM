// The status bar item for the heavy job running now, such as a training run.
import { el } from "../dom.js";
import { showTool } from "../ide/editor-area.js";
import { onJob } from "./events.js";

const PANEL_OF: Partial<Record<MlJobKind, string>> = { train: "runs", setup: "ml-setup", download: "ml-setup", synthesize: "datasets", evaluate: "models", generate: "models" };

export function initJobStatus(): void {
  const item = el("sb-ml");
  const text = el("sb-ml-text");
  let kind: MlJobKind | null = null;
  item.onclick = () => {
    if (kind && document.getElementById("app")!.classList.contains("ide")) showTool(PANEL_OF[kind] || "deploy");
  };
  onJob((job) => {
    kind = job?.kind || null;
    item.classList.toggle("hidden", !job);
    if (!job) return;
    const pct = job.total ? ` ${Math.round(((job.done || 0) / job.total) * 100)}%` : "";
    text.textContent = `${job.label}${pct}`;
    item.title = `${job.label}: ${job.text}. Click to open.`;
  });
}
