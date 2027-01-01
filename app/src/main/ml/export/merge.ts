// Folds an adapter into its base model, once per version, for export.
import * as fs from "fs";
import * as path from "path";
import { modelOf } from "../evaluate";
import type { JobHandle } from "../jobs";
import { paths } from "../paths";
import { runScript } from "../python";
import { change } from "../registry";
import { scriptFor } from "../runs/config";

async function mergedFolder(projectId: string, id: string, version: MlModelVersion, job: JobHandle): Promise<string> {
  if (version.kind === "full") return version.path;
  if (version.merged && fs.existsSync(path.join(version.merged, "config.json"))) return version.merged;
  const out = path.join(paths.work(projectId, "models", id), "merged");
  job.update("Merging the adapter into the base model");
  const script = runScript(scriptFor(version.backend, "merge"), { ...modelOf(version), out });
  job.onStop(script.stop);
  await script.done;
  change(projectId, id, () => ({ merged: out }));
  return out;
}

export { mergedFolder };
