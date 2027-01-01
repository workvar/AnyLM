// Every Dev tools call, by name. Each folder here holds one tool.
import * as architecture from "./architecture";
import * as browser from "./browser";
import * as coverage from "./coverage";
import * as db from "./db";
import * as docs from "./docs";
import * as edits from "./edits";
import * as evals from "./evals";
import * as files from "./files";
import * as items from "./items";
import * as packages from "./packages";
import * as release from "./release";
import * as requests from "./requests";
import * as setup from "./setup";
import * as templates from "./templates";
import * as trace from "./trace";
import * as ml from "../ml";
import * as usage from "../usage";
import type { DevHandlers } from "./types";

const handlers: DevHandlers = {
  ...items.handlers,
  ...files.handlers,
  ...setup.handlers,
  ...templates.handlers,
  ...trace.handlers,
  ...db.handlers,
  ...requests.handlers,
  ...packages.handlers,
  ...coverage.handlers,
  ...architecture.handlers,
  ...edits.handlers,
  ...docs.handlers,
  ...browser.handlers,
  ...evals.handlers,
  ...release.handlers,
  ...ml.handlers,
  ...usage.handlers,
};

export { handlers };
