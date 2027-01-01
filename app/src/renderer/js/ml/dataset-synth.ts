// Fields for writing examples with a teacher model that runs in Ollama.
import { node } from "../dom.js";
import { field, input, row, select, textarea } from "../dev/ui.js";

export function synthFields() {
  const root = node("div");
  const teacher = select("Teacher model", [["", "Loading models..."]]);
  const task = textarea("Answer customer questions about orders in two or three friendly sentences.", "", 3, "Task");
  const examples = textarea("Q: Where is my order?\nA: ...", "", 4, "Examples");
  const count = input("200", "200", "Examples to write");
  count.type = "number";
  void window.api.listModels().then((names) => {
    teacher.replaceChildren(...(names.length ? names : [""]).map((n) => {
      const o = node("option", "", n || "No models in Ollama");
      o.value = n;
      return o;
    }));
  });
  root.append(
    node("p", "dev-muted", "A model in Ollama writes new examples from your description. Check a sample before training on them."),
    row(field("Teacher model", teacher), field("How many", count)),
    field("What the model should learn to do", task),
    field("A few examples of your own (optional)", examples)
  );
  const value = (): DatasetSource => {
    if (!teacher.value) throw new Error("install a model in Ollama to write examples with");
    if (!task.value.trim()) throw new Error("describe the task first");
    return { kind: "synthetic", teacher: teacher.value, task: task.value.trim(), examples: examples.value.trim(), count: Math.max(10, Number(count.value) || 200) };
  };
  return { root, value };
}
