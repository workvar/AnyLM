// Every Dev tool, in the groups the side bar shows.
import { architecturePanel } from "./architecture.js";
import { browserPanel } from "./browser.js";
import { coveragePanel } from "./coverage.js";
import { databasePanel } from "./database.js";
import { docsPanel } from "./docs.js";
import { editsPanel } from "./edits.js";
import { evalsPanel } from "./evals.js";
import { packagesPanel } from "./packages.js";
import type { Panel } from "./panel.js";
import { releasePanel } from "./release.js";
import { requestsPanel } from "./requests.js";
import { rulesPanel } from "./rules.js";
import { setupPanel } from "./setup.js";
import { tasksPanel } from "./tasks.js";
import { tracePanel } from "./trace.js";
import { STUDIO_PANELS } from "../ml/panels.js";

export const PANEL_GROUPS: Array<[string, Panel[]]> = [
  ["AI work", [tasksPanel, editsPanel, rulesPanel, evalsPanel]],
  ["Code", [architecturePanel, coveragePanel, tracePanel]],
  ["Run", [browserPanel, requestsPanel, databasePanel]],
  ["Project", [setupPanel, packagesPanel, docsPanel, releasePanel]],
];
/** Dev tools and Model studio screens, by id. Both open as editor tabs. */
export const PANELS = new Map([...STUDIO_PANELS, ...PANEL_GROUPS.flatMap(([, panels]) => panels)].map((panel) => [panel.id, panel]));
