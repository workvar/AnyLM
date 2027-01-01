// A strip that shows the heavy job running now, with its progress and Stop.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import { button } from "../dev/ui.js";
import { onJob } from "./events.js";

/** Returns the strip and a function that stops following the job. */
export function jobBar(kinds?: MlJobKind[]): { root: UiElement; leave: () => void } {
  const root = node("div", "ml-job hidden");
  root.setAttribute("role", "status");
  const text = node("span", "ml-job-text");
  const bar = node("progress", "ml-progress");
  const stop = button("Stop", null, () => call("ml.cancel", {}));
  root.append(node("span", "codicon codicon-loading codicon-modifier-spin"), text, bar, stop);
  const leave = onJob((job) => {
    const shown = !!job && (!kinds || kinds.includes(job.kind));
    root.classList.toggle("hidden", !shown);
    if (!shown) return;
    text.textContent = `${job.label}: ${job.text}`;
    const known = job.total != null && job.total > 0;
    bar.classList.toggle("hidden", !known);
    if (known) {
      bar.setAttribute("max", String(job.total));
      bar.setAttribute("value", String(job.done || 0));
    }
  });
  return { root, leave };
}
