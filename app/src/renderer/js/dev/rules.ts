// Project rules: approve the suggested ones, write your own.
import { node } from "../dom.js";
import { listItems, removeItem, saveItem } from "./call.js";
import type { Panel } from "./panel.js";
import { button, createNotice, empty, row, textarea } from "./ui.js";

async function render(body: UiElement): Promise<void> {
  const notice = createNotice();
  const list = node("div");
  const text = textarea("For example: use the existing date helper instead of new Date()", "", 2, "New rule");

  const ruleCard = (rule: DevItem<ProjectRule>): UiElement => {
    const card = node("div", "dev-card");
    const edited = textarea("Rule", rule.text, 2);
    const save = (status: ProjectRule["status"]) => async () => {
      if (!edited.value.trim()) throw new Error("the rule is empty");
      await saveItem("rule", { text: edited.value.trim(), status, source: rule.source }, rule.id);
      await load();
    };
    edited.onchange = () => void save(rule.status)().catch((e) => notice.fail(e));
    if (rule.source) card.appendChild(node("p", "dev-muted", `Learned from ${rule.source}`));
    card.append(
      edited,
      row(
        rule.status === "active"
          ? button("Turn off", notice, save("off"))
          : button(rule.status === "suggested" ? "Approve" : "Turn on", notice, save("active"), "primary small"),
        button(rule.status === "suggested" ? "Dismiss" : "Delete", notice, async () => {
          await removeItem("rule", rule.id);
          await load();
        })
      )
    );
    return card;
  };
  const section = (title: string, rules: DevItem<ProjectRule>[]) =>
    rules.length ? [node("h3", "", title), ...rules.map(ruleCard)] : [];
  const load = async () => {
    const rules = await listItems("rule");
    const by = (status: ProjectRule["status"]) => rules.filter((r) => r.status === status);
    list.replaceChildren(
      ...section("Waiting for your approval", by("suggested")),
      ...section("In use", by("active")),
      ...section("Off", by("off"))
    );
    if (!rules.length) list.appendChild(empty("No rules yet. Undo or rewrite an AI edit and one is suggested here."));
  };
  const add = button("Add rule", notice, async () => {
    if (!text.value.trim()) throw new Error("write the rule first");
    await saveItem("rule", { text: text.value.trim(), status: "active", source: "" });
    text.value = "";
    await load();
  });
  body.append(text, row(add), notice.root, list);
  await load();
}

export const rulesPanel: Panel = {
  id: "rules",
  title: "Rules",
  help: "Rules in use are given to every AI in this project. Suggested rules do nothing until you approve them.",
  render,
};
