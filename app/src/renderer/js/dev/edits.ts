// Changes AIs made to files: review, undo, and learn from corrections.
import { node } from "../dom.js";
import { promptText } from "../prompt.js";
import { call } from "./call.js";
import { diffView } from "./diff-view.js";
import type { Panel, Workspace } from "./panel.js";
import { badge, button, createNotice, empty, link, row, shortDate, type Notice } from "./ui.js";

const STATUS: Record<EditStatus, [string, "ok" | "warn" | "fail" | "plain"]> = {
  open: ["New", "plain"],
  kept: ["Kept", "ok"],
  rejected: ["Undone", "fail"],
  rewritten: ["You rewrote it", "warn"],
  replaced: ["Changed again later", "plain"],
  gone: ["File removed", "plain"],
};

interface Actions {
  notice: Notice;
  workspace: Workspace;
  reload: () => Promise<void>;
}

async function suggestRule(edit: AiEdit, reason: string, { notice, workspace }: Actions): Promise<void> {
  notice.say("Working out a rule from your correction…");
  await call("edits.learn", { id: edit.id, reason });
  workspace.show("rules");
}

async function undo(edit: AiEdit, actions: Actions): Promise<void> {
  await call("edits.reject", { id: edit.id });
  await actions.reload();
  const reason = await promptText("Undone. What was wrong? Your answer becomes a suggested rule.", "");
  if (!reason) return;
  try {
    await suggestRule(edit, reason, actions);
  } catch (e) {
    // The undo itself worked, so say what did not.
    throw new Error(`The edit was undone, but no rule was suggested: ${(e as Error).message}`);
  }
}

function editCard(edit: AiEdit, actions: Actions): UiElement {
  const card = node("div", "dev-card");
  card.dataset.edit = edit.id;
  const [label, tone] = STATUS[edit.status];
  const head = row(
    link(edit.path, () => actions.workspace.show("files", { path: edit.path })),
    badge(label, tone),
    node("span", "dev-muted", `+${edit.added} -${edit.removed}`)
  );
  const body = node("div");
  const toggle = button("Show changes", actions.notice, async () => {
    if (body.firstChild) {
      body.innerHTML = "";
      toggle.textContent = "Show changes";
      return;
    }
    body.appendChild(diffView(await call("edits.diff", { id: edit.id })));
    toggle.textContent = "Hide changes";
  });
  const { notice, reload } = actions;
  const isOpen = edit.status === "open";
  card.append(
    head,
    node("p", "dev-muted", `${edit.model || "Unknown model"}, ${shortDate(edit.createdAt)}`),
    node("p", "", edit.prompt),
    row(
      toggle,
      isOpen
        ? button("Keep", notice, async () => {
            await call("edits.keep", { id: edit.id });
            await reload();
          })
        : null,
      isOpen || edit.status === "kept" ? button("Undo", notice, () => undo(edit, actions), "danger small") : null,
      (edit.status === "rewritten" || edit.status === "rejected") && !edit.learned
        ? button("Suggest a rule", notice, () => suggestRule(edit, "", actions))
        : null
    ),
    body
  );
  return card;
}

async function render(body: UiElement, workspace: Workspace, target?: string): Promise<void> {
  const notice = createNotice();
  const list = node("div");
  const reload = async () => {
    const edits = await call("edits.list", {});
    list.replaceChildren(...edits.map((edit) => editCard(edit, { notice, workspace, reload })));
    if (!edits.length) list.appendChild(empty("No edits yet. When an AI writes a file in this project, it appears here."));
  };
  body.append(notice.root, list);
  await reload();
  const card = target ? list.querySelector(`[data-edit="${CSS.escape(target)}"]`) : null;
  if (card) {
    card.scrollIntoView({ block: "start" });
    card.querySelectorAll("button")[1]?.click();
  }
}

export const editsPanel: Panel = {
  id: "edits",
  title: "AI edits",
  help: "Every file an AI wrote with its file tools. Changes made by shell commands are not recorded.",
  render,
};
