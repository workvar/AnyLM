// Training run records, and each run's metrics as a JSON Lines file.
import * as fs from "fs";
import * as path from "path";
import * as items from "../../dev/items";
import { paths } from "../paths";

const KIND = "ml-run";

const runDir = (projectId: string, id: string) => paths.work(projectId, "runs", id);
const metricsFile = (projectId: string, id: string) => path.join(runDir(projectId, id), "metrics.jsonl");

function getRun(projectId: string, id: string): items.Stored<TrainRun> {
  const run = items.get<TrainRun>(projectId, KIND, id);
  if (!run) throw new Error("that training run no longer exists");
  return run;
}

function saveRun(projectId: string, run: TrainRun, id?: string): items.Stored<TrainRun> {
  return items.save(projectId, KIND, run, id);
}

function listRuns(projectId: string, live: Set<string>): items.Stored<TrainRun>[] {
  return items.list<TrainRun>(projectId, KIND).reverse().map((run) => {
    // A run the app was training when it quit can go on from its last checkpoint.
    if ((run.status === "running" || run.status === "stopping") && !live.has(run.id)) {
      return saveRun(projectId, { ...run, status: "stopped", finishedAt: run.finishedAt || run.updatedAt }, run.id);
    }
    return run;
  });
}

function appendMetric(projectId: string, id: string, metric: RunMetric): void {
  fs.appendFileSync(metricsFile(projectId, id), JSON.stringify(metric) + "\n");
}

function readMetrics(projectId: string, id: string): RunMetric[] {
  const file = metricsFile(projectId, id);
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

function removeRun(projectId: string, id: string): boolean {
  fs.rmSync(runDir(projectId, id), { recursive: true, force: true });
  return items.remove(projectId, KIND, id);
}

export { KIND as RUN_KIND, runDir, getRun, saveRun, listRuns, appendMetric, readMetrics, removeRun };
