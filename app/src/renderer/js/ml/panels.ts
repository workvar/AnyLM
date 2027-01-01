// The Model studio screens, in the order the side bar shows them.
import type { Panel } from "../dev/panel.js";
import { datasetsPanel } from "./datasets.js";
import { deployPanel } from "./deploy.js";
import { modelsPanel } from "./models.js";
import { runsPanel } from "./runs.js";
import { mlSetupPanel } from "./setup.js";
import { studioPanel } from "./studio.js";
import { trainPanel } from "./train.js";
import { usagePanel } from "../usage/dashboard.js";

export const STUDIO_PANELS: Panel[] = [studioPanel, mlSetupPanel, datasetsPanel, trainPanel, runsPanel, modelsPanel, deployPanel, usagePanel];

