// Setup check, and starting from a template.
import { node } from "../dom.js";
import { call } from "./call.js";
import type { Panel } from "./panel.js";
import { badge, button, copyText, createNotice, row, select } from "./ui.js";

const LABELS: Record<CheckLevel, string> = { ok: "Ready", warn: "Check", fail: "Needs fixing" };

function checkRow(check: SetupCheck): UiElement {
  const item = node("div", "dev-item");
  const main = node("div", "dev-item-main");
  main.append(node("strong", "", check.title), node("p", "dev-muted", check.detail));
  item.append(badge(LABELS[check.level], check.level), main);
  if (check.fix) {
    const command = node("code", "", check.fix);
    const copy = button("Copy", null, () => {
      copyText(check.fix!);
      copy.textContent = "Copied";
    });
    main.appendChild(row(command, copy));
  }
  return item;
}

async function render(body: UiElement): Promise<void> {
  const notice = createNotice();
  const results = node("div");
  const check = async () => {
    results.replaceChildren(node("p", "dev-muted", "Checking…"));
    try {
      const checks = await call("setup.check", {});
      const order: CheckLevel[] = ["fail", "warn", "ok"];
      checks.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
      results.replaceChildren(...checks.map(checkRow));
    } catch (e) {
      results.replaceChildren();
      throw e;
    }
  };
  const templates = await call("templates.list", {});
  const choice = select("Template", templates.map((t) => [t.id, `${t.name}: ${t.description}`]));
  const add = button("Add files", notice, async () => {
    const files = await call("templates.apply", { id: choice.value });
    notice.say(`Added ${files.length} files.`);
    await check();
  });
  body.append(
    row(button("Check again", notice, check)),
    notice.root,
    results,
    node("h3", "", "Start from a template"),
    node("p", "dev-muted", "Adds starter files to this project's folder. Existing files are never replaced."),
    row(choice, add)
  );
  await check();
}

export const setupPanel: Panel = {
  id: "setup",
  title: "Setup check",
  help: "Finds missing tools, wrong versions, packages that are not installed, and missing .env keys.",
  render,
};
