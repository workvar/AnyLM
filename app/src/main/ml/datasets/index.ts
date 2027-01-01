// Datasets of a project: import, preview, create and remove.
import { dialog } from "electron";
import * as fs from "fs";
import * as path from "path";
import { resolveIn } from "../../dev/folder";
import * as items from "../../dev/items";
import type { DevHandlers } from "../../dev/types";
import { withJob } from "../jobs";
import { fromChats } from "./chats";
import { readTable } from "./read";
import { guessMapping, readyFormat, toExamples, type Example } from "./shape";
import { synthesize } from "./synth";
import { writeDataset } from "./write";

const KIND = "ml-dataset";
const PREVIEW_ROWS = 20;

/** A path you typed is inside the project; a picked one may be anywhere. */
const absolute = (root: string, file: string) => (path.isAbsolute(file) ? file : resolveIn(root, file));

async function examplesFrom(root: string, projectId: string, source: DatasetSource, mapping: DatasetMapping): Promise<{ examples: Example[]; label: string }> {
  if (source.kind === "chats") return { examples: fromChats(projectId), label: "This project's chats" };
  if (source.kind === "synthetic") {
    const examples = await withJob("synthesize", "Writing training examples", projectId, (job) =>
      synthesize(source.teacher, source.task, source.examples, source.count, job)
    );
    return { examples, label: `Written by ${source.teacher}` };
  }
  const table = await readTable(absolute(root, source.path));
  return { examples: toExamples(table, mapping, readyFormat(table.objects)), label: path.basename(source.path) };
}

function folderOf(root: string, record: DatasetRecord): string {
  return resolveIn(root, record.folder);
}

function find(projectId: string, id: string): items.Stored<DatasetRecord> {
  const record = items.get<DatasetRecord>(projectId, KIND, id);
  if (!record) throw new Error("that dataset no longer exists");
  return record;
}

const handlers: DevHandlers = {
  "ml.datasets.list": ({ project }) => items.list<DatasetRecord>(project.id, KIND).reverse(),
  "ml.datasets.pick": async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: "Choose training data",
      properties: ["openFile"],
      filters: [{ name: "Data", extensions: ["csv", "tsv", "xlsx", "xlsm", "json", "jsonl", "ndjson", "txt"] }],
    });
    return canceled ? null : filePaths[0] || null;
  },
  "ml.datasets.preview": async ({ root }, { path: file }) => {
    const table = await readTable(absolute(root, file));
    return {
      columns: table.columns,
      rows: table.rows.slice(0, PREVIEW_ROWS).map((row) => row.map((c) => (c.length > 300 ? `${c.slice(0, 300)}…` : c))),
      total: table.rows.length,
      ready: readyFormat(table.objects),
      guess: guessMapping(table.columns),
    };
  },
  "ml.datasets.create": async ({ project, root }, { name, source, mapping, split }) => {
    const { examples, label } = await examplesFrom(root, project.id, source, mapping);
    const record = writeDataset(root, name.trim() || "Dataset", label, examples, split);
    return items.save(project.id, KIND, record);
  },
  "ml.datasets.sample": ({ project, root }, { id, split }) => {
    const file = path.join(folderOf(root, find(project.id, id)), `${split}.jsonl`);
    if (!fs.existsSync(file)) return [];
    return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).slice(0, 50).map((line) => JSON.parse(line));
  },
  "ml.datasets.remove": ({ project }, { id }) => items.remove(project.id, KIND, id),
};

export { handlers, find as findDataset, folderOf as datasetFolder, KIND as DATASET_KIND };
