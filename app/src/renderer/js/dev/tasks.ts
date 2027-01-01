// Task board: write tasks down, give them to a model, review the result.
import { node } from "../dom.js";
import { state } from "../state.js";
import { isBusy } from "../turns.js";
import { startChat } from "./ask-ai.js";
import { listItems, projectId, removeItem, saveItem } from "./call.js";
import type { Panel } from "./panel.js";
import { button, createNotice, empty, input, link, row, select, textarea } from "./ui.js";

const COLUMNS: Array<[TaskStatus, string]> = [
  ["todo", "To do"],
  ["doing", "In progress"],
  ["review", "To review"],
  ["done", "Done"],
];
const ROLES: Record<string, string> = {
  Coder: "Make the change in this project. Keep it small and match the existing code.",
  Planner: "Write a step by step plan. Do not change any files.",
  Reviewer: "Review the code for this and list the problems you find, worst first. Do not change any files.",
  Tester: "Run and check this. Report what works and what fails, with the evidence.",
  Writer: "Write or update the documentation for this.",
};

async function start(task: DevItem<DevTask>): Promise<void> {
  // Kept, because you may have opened another project before it finishes.
  const project = projectId();
  const { threadId, finished } = await startChat({
    title: task.title,
    model: task.model,
    prompt: [task.title, task.notes, ROLES[task.role]].filter(Boolean).join("\n\n"),
  });
  const update = async (status: TaskStatus) => {
    const items = (await window.api.dev("items.list", project, { kind: "task" })) as DevItem<DevTask>[];
    const latest = items.find((t) => t.id === task.id);
    // Leave it alone if it was deleted or already moved by hand.
    if (!latest || (status === "review" && latest.status !== "doing")) return;
    const data: DevTask = { ...latest, status, threadId };
    await window.api.dev("items.save", project, { kind: "task", id: task.id, data });
  };
  await update("doing");
  await finished;
  const thread = await window.api.getThread(project, threadId);
  const last = thread?.messages[thread.messages.length - 1];
  await update(last?.role === "assistant" ? "review" : "todo");
}

async function render(body: UiElement): Promise<void> {
  const notice = createNotice();
  const board = node("div", "dev-board");
  const { openThread } = await import("../threads.js");

  const card = (task: DevItem<DevTask>): UiElement => {
    const c = node("div", "dev-card");
    const status = select("Column", COLUMNS, task.status);
    status.onchange = async () => {
      await saveItem("task", { ...task, status: status.value as TaskStatus }, task.id);
      await load();
    };
    const busy = !!task.threadId && isBusy(`thread:${task.threadId}`);
    c.append(node("strong", "", task.title));
    if (task.notes) c.appendChild(node("p", "dev-muted", task.notes));
    c.appendChild(node("p", "dev-muted", task.model ? `${task.role}, ${task.model}` : "For you"));
    c.append(
      row(
        status,
        task.model && !busy && task.status !== "done"
          ? button(task.threadId ? "Start again" : "Start", notice, () => start(task), "primary small")
          : null,
        button("Delete", notice, async () => {
          await removeItem("task", task.id);
          await load();
        })
      )
    );
    if (task.threadId) {
      c.appendChild(
        link(busy ? "Working, open chat" : "Open chat", () => {
          state.current = state.viewProject;
          void openThread(task.threadId!).catch(() => notice.fail("That chat was deleted."));
        })
      );
    }
    return c;
  };
  const load = async () => {
    const tasks = await listItems("task");
    board.replaceChildren(
      ...COLUMNS.map(([id, title]) => {
        const column = node("div", "dev-column");
        const own = tasks.filter((t) => t.status === id);
        column.append(node("h3", "", `${title} (${own.length})`), ...own.map(card));
        if (!own.length) column.appendChild(empty("Empty"));
        return column;
      })
    );
  };

  const title = input("What needs doing?", "", "Task");
  const notes = textarea("Details (optional)", "", 2);
  const model = select("Assign to", [["", "Me"], ...state.models.map((m): [string, string] => [m, m])]);
  const role = select("Role", Object.keys(ROLES).map((r) => [r, r]));
  const add = button(
    "Add task",
    notice,
    async () => {
      if (!title.value.trim()) throw new Error("write what needs doing first");
      await saveItem("task", {
        title: title.value.trim(),
        notes: notes.value.trim(),
        status: "todo",
        model: model.value,
        role: role.value,
        threadId: null,
      });
      title.value = "";
      notes.value = "";
      await load();
    },
    "primary small"
  );
  title.onkeydown = (e) => {
    if (e.key === "Enter") add.click();
  };
  body.append(title, notes, row(model, role, add), notice.root, board);
  await load();
}

export const tasksPanel: Panel = {
  id: "tasks",
  title: "Tasks",
  help: "Give a task to a local model with a role. It works in its own chat, then the task moves to review.",
  render,
};
