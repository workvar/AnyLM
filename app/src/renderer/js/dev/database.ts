// Database viewer and query runner.
import { node } from "../dom.js";
import { call } from "./call.js";
import type { Panel } from "./panel.js";
import { button, checkbox, createNotice, empty, input, link, row, select, table, textarea } from "./ui.js";

function quoted(name: string): string {
  return name.split(".").map((part) => `"${part.replace(/"/g, '""')}"`).join(".");
}

function summary(result: DbResult): string {
  const count = result.columns.length
    ? `${result.truncated ? "First " : ""}${result.rows.length} rows`
    : `${result.changes ?? 0} rows changed`;
  return `${count} in ${result.ms} ms.`;
}

/** Queries for one connection: its tables, an editor, and the result. */
async function paintConnection(host: UiElement, connection: DbConnection): Promise<void> {
  host.innerHTML = "";
  const notice = createNotice();
  const list = node("div", "dev-list");
  const sql = textarea("SELECT * FROM ...", "", 5, "Query");
  const changes = checkbox("Allow changes");
  const result = node("div");
  const run = async () => {
    const reply = await call("db.query", { id: connection.id, sql: sql.value, allowChanges: changes.box.checked });
    result.replaceChildren(reply.columns.length ? table(reply.columns, reply.rows) : node("div"));
    notice.say(summary(reply));
    if (changes.box.checked) await loadTables();
  };
  const runButton = button("Run", notice, run, "primary small");
  sql.onkeydown = (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) runButton.click();
  };
  const loadTables = async () => {
    const tables = await call("db.tables", { id: connection.id });
    list.replaceChildren(
      ...tables.map((t) => {
        const item = link(t.name, () => {
          sql.value = `SELECT * FROM ${quoted(t.name)} LIMIT 100`;
          changes.box.checked = false;
          runButton.click();
        });
        item.title = t.columns.map((c) => `${c.name} ${c.type}`).join("\n");
        return item;
      })
    );
    if (!tables.length) list.appendChild(empty("No tables yet."));
  };
  const side = node("div", "dev-side");
  side.append(node("h3", "", "Tables"), list);
  const main = node("div", "dev-main");
  main.append(sql, row(runButton, changes.root), notice.root, result);
  const split = node("div", "dev-split");
  split.append(side, main);
  host.appendChild(split);
  await loadTables().catch((e) => notice.fail(e));
}

function connectForm(notice: ReturnType<typeof createNotice>, onAdded: (id: string) => Promise<void>): UiElement {
  const type = select("Type", [["postgres", "PostgreSQL"], ["sqlite", "SQLite file"]]);
  const name = input("Name");
  const target = input("postgres://user:password@localhost:5432/name", "", "Address or file");
  type.onchange = () => {
    target.placeholder =
      type.value === "sqlite" ? "Path to the file" : "postgres://user:password@localhost:5432/name";
  };
  const add = button("Connect", notice, async () => {
    const saved = await call("db.connect", {
      name: name.value,
      type: type.value as DbConnection["type"],
      target: target.value.trim(),
    });
    await onAdded(saved.id);
  });
  const form = node("details", "dev-details");
  form.append(node("summary", "", "Add a connection"), row(type, name), target, row(add));
  return form;
}

async function render(body: UiElement): Promise<void> {
  const notice = createNotice();
  const bar = node("div");
  const host = node("div");
  const load = async (selected?: string) => {
    const connections = await call("db.connections", {});
    bar.innerHTML = "";
    if (!connections.length) {
      host.replaceChildren(empty("No SQLite files were found in this project. Add a connection to begin."));
      return;
    }
    const current = connections.find((c) => c.id === selected) || connections[0];
    const picker = select("Database", connections.map((c) => [c.id, `${c.name} (${c.type})`]), current.id);
    picker.onchange = () => void load(picker.value);
    const forget = current.id.startsWith("file:")
      ? null
      : button("Remove", notice, async () => {
          await call("db.forget", { id: current.id });
          await load();
        });
    bar.appendChild(row(picker, forget));
    await paintConnection(host, current);
  };
  body.append(bar, notice.root, connectForm(notice, load), host);
  await load();
}

export const databasePanel: Panel = {
  id: "database",
  title: "Database",
  keep: true,
  help: "Browse tables and run queries. Queries can only read, unless you turn on Allow changes.",
  render,
};
