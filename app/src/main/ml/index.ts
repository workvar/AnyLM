// Every model development call, by name. Each area has its own module.
import type { DevHandlers } from "../dev/types";
import * as datasets from "./datasets";
import * as deploy from "./deploy";
import * as evaluate from "./evaluate";
import * as registry from "./registry";
import * as runs from "./runs";
import * as setup from "./setup";

const handlers: DevHandlers = {
  ...setup.handlers,
  ...datasets.handlers,
  ...runs.handlers,
  ...registry.handlers,
  ...evaluate.handlers,
  ...deploy.handlers,
};

/** Stops training and the local server when the app quits. */
function shutdown(): void {
  runs.stopAllRuns();
  deploy.stopServer();
}

export { handlers, shutdown };
export const WITHOUT_PROJECT = setup.WITHOUT_PROJECT;
