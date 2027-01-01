// The latest runs and model versions, on the studio overview.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Workspace } from "../dev/panel.js";
import { badge, link, shortDate, table } from "../dev/ui.js";
import { loss, methodName, STATUS_TEXT, STATUS_TONE } from "./format.js";

export async function recentRuns(workspace: Workspace): Promise<UiElement> {
  const root = node("div");
  const runs = (await call("ml.runs.list", {})).sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 5);
  if (!runs.length) return root;
  root.append(node("h3", "", "Recent runs"), table(["Run", "State", "Method", "Validation loss", "Started"], runs.map((r) => [
    link(r.settings.name, () => workspace.show("runs", r.id)),
    badge(STATUS_TEXT[r.status], STATUS_TONE[r.status]),
    methodName(r.settings.method),
    loss(r.bestValLoss),
    shortDate(r.startedAt),
  ])));
  return root;
}
