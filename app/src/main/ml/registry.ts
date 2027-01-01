// Model versions: what each finished run produced, and what was done with it
// since (tests, exports, deployments).
import * as items from "../dev/items";
import type { DevHandlers } from "../dev/types";
import { findDataset } from "./datasets";
import { find as findBase } from "./models";

const KIND = "ml-model";

function getVersion(projectId: string, id: string): items.Stored<MlModelVersion> {
  const version = items.get<MlModelVersion>(projectId, KIND, id);
  if (!version) throw new Error("that model version no longer exists");
  return version;
}

function saveVersion(projectId: string, version: MlModelVersion, id?: string): items.Stored<MlModelVersion> {
  return items.save(projectId, KIND, version, id);
}

function change(projectId: string, id: string, edit: (v: MlModelVersion) => Partial<MlModelVersion>): items.Stored<MlModelVersion> {
  const current = getVersion(projectId, id);
  return saveVersion(projectId, { ...current, ...edit(current) }, id);
}

/** Registers what a finished run made, as the next version of its name. */
function register(projectId: string, runId: string, run: TrainRun): items.Stored<MlModelVersion> {
  const s = run.settings;
  const same = items.list<MlModelVersion>(projectId, KIND).filter((v) => v.name === s.name);
  let baseName = s.base;
  let datasetName = s.datasetId;
  try {
    baseName = findBase(s.base).name;
    datasetName = findDataset(projectId, s.datasetId).name;
  } catch {}
  return saveVersion(projectId, {
    name: s.name, version: same.length + 1, runId, base: s.base, baseName, datasetId: s.datasetId, datasetName,
    method: s.method, backend: run.backend, kind: s.method === "full" || s.method === "scratch" ? "full" : "adapter",
    path: run.output!, merged: null, exports: [], evaluation: null, deployments: [], notes: "",
  });
}

function addDeployment(projectId: string, id: string, deployment: Omit<MlDeployment, "at">): items.Stored<MlModelVersion> {
  return change(projectId, id, (v) => ({
    deployments: [{ ...deployment, at: new Date().toISOString() }, ...v.deployments.filter((d) => !(d.kind === deployment.kind && d.target === deployment.target))],
  }));
}

const handlers: DevHandlers = {
  "ml.registry.list": ({ project }) => items.list<MlModelVersion>(project.id, KIND).reverse(),
  "ml.registry.update": ({ project }, { id, name, notes }) =>
    change(project.id, id, (v) => ({ name: name?.trim() || v.name, notes: notes ?? v.notes })),
  "ml.registry.remove": ({ project }, { id }) => items.remove(project.id, KIND, id),
};

export { handlers, getVersion, saveVersion, change, register, addDeployment };
