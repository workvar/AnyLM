// Adds and changes model tests.
import { node } from "../dom.js";
import { saveItem } from "./call.js";
import { button, field, input, row, textarea, type Notice } from "./ui.js";

export function evalForm(notice: Notice, onSaved: () => Promise<void>) {
  const name = input("Name");
  const prompt = textarea("What to ask the model", "", 4, "Prompt");
  const files = textarea("src/app.ts", "", 2, "Files to include");
  const must = textarea("One per line. Write /pattern/ for a regular expression.", "", 2, "Reply must contain");
  const mustNot = textarea("One per line", "", 2, "Reply must not contain");
  let id: string | undefined;

  const root = node("details", "dev-details");
  const heading = node("summary", "", "Add a test");
  const fill = (test?: DevItem<EvalCase>) => {
    id = test?.id;
    name.value = test?.name || "";
    prompt.value = test?.prompt || "";
    files.value = test?.files || "";
    must.value = test?.mustInclude || "";
    mustNot.value = test?.mustNotInclude || "";
    heading.textContent = test ? `Change "${test.name}"` : "Add a test";
  };
  const save = button("Save test", notice, async () => {
    if (!prompt.value.trim()) throw new Error("write what to ask the model first");
    if (!must.value.trim() && !mustNot.value.trim()) throw new Error("add at least one check, or there is nothing to score");
    await saveItem(
      "eval",
      {
        name: name.value.trim() || prompt.value.trim().slice(0, 40),
        prompt: prompt.value,
        files: files.value,
        mustInclude: must.value,
        mustNotInclude: mustNot.value,
      },
      id
    );
    fill();
    root.open = false;
    await onSaved();
  });
  root.append(
    heading,
    field("Name", name),
    field("Prompt", prompt),
    field("Project files to include, one path per line", files),
    field("Reply must contain", must),
    field("Reply must not contain", mustNot),
    row(save)
  );
  return {
    root,
    edit(test: DevItem<EvalCase>) {
      fill(test);
      root.open = true;
      root.scrollIntoView({ block: "nearest" });
    },
  };
}
