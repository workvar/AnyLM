// Makes a dataset from a file, from this project's chats, or with a teacher model.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import { button, field, input, row, select, type Notice } from "../dev/ui.js";
import { columnMapping } from "./dataset-mapping.js";
import { synthFields } from "./dataset-synth.js";

const SOURCES: Array<[DatasetSource["kind"], string]> = [
  ["file", "A file: CSV, TSV, Excel, JSON or JSON Lines"],
  ["chats", "This project's chats"],
  ["synthetic", "Write examples with a local model"],
];

function splitFields() {
  const valid = input("10", "10", "Validation percent");
  const test = input("10", "10", "Test percent");
  const seed = input("42", "42", "Seed");
  for (const i of [valid, test, seed]) i.type = "number";
  const root = row(field("Validation %", valid), field("Test %", test), field("Shuffle seed", seed));
  const value = (): DatasetSplit => ({ valid: Number(valid.value) / 100, test: Number(test.value) / 100, seed: Number(seed.value) || 42 });
  return { root, value };
}

export function datasetForm(notice: Notice, onMade: () => Promise<void>): UiElement {
  const root = node("details", "dev-details");
  root.open = true;
  const name = input("Support replies", "", "Dataset name");
  const kind = select("Source", SOURCES);
  const place = node("div");
  const split = splitFields();
  const mapping = columnMapping();
  const synth = synthFields();
  let path = "";

  const choose = button("Choose file", notice, async () => {
    const picked = await call("ml.datasets.pick", {});
    if (!picked) return;
    path = picked;
    chosen.textContent = picked;
    if (!name.value) name.value = picked.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, "");
    mapping.show(await call("ml.datasets.preview", { path: picked }));
  });
  const chosen = node("span", "dev-muted", "No file chosen");
  const paint = () => {
    const k = kind.value as DatasetSource["kind"];
    if (k === "file") place.replaceChildren(row(choose, chosen), mapping.root);
    else if (k === "chats") place.replaceChildren(node("p", "dev-muted", "Each of your messages becomes a prompt, and the reply that followed it becomes the answer."));
    else place.replaceChildren(synth.root);
  };
  kind.onchange = paint;
  paint();

  const make = button("Make dataset", notice, async () => {
    if (!name.value.trim()) throw new Error("give the dataset a name");
    const k = kind.value as DatasetSource["kind"];
    if (k === "file" && !path) throw new Error("choose a file first");
    const source: DatasetSource = k === "file" ? { kind: "file", path } : k === "chats" ? { kind: "chats" } : synth.value();
    const made = await call("ml.datasets.create", {
      name: name.value.trim(),
      source,
      mapping: k === "file" ? mapping.value() : { format: "instruction" },
      split: split.value(),
    });
    notice.say(`Made "${made.name}": ${made.counts.train} training, ${made.counts.valid} validation and ${made.counts.test} test examples.`);
    name.value = "";
    await onMade();
  }, "primary small");

  root.append(node("summary", "", "New dataset"), field("Name", name), field("Make it from", kind), place, split.root, row(make));
  return root;
}
