// Offline docs for the library versions this project has installed.
import { node } from "../dom.js";
import { call, onProgress } from "./call.js";
import type { Panel } from "./panel.js";
import { badge, button, createNotice, empty, input, row, table } from "./ui.js";

async function render(body: UiElement): Promise<void> {
  const notice = createNotice();
  const list = node("div");
  const query = input("Search the stored docs");
  const results = node("div");

  const store = async (keys: string[]) => {
    const stop = onProgress("docs", (p) => notice.say(`${p.text}: ${p.done} of ${p.total} parts`));
    notice.say("Reading docs…");
    try {
      paint(await call("docs.index", { keys }));
      notice.say("Stored.");
    } catch (e) {
      paint(await call("docs.list", {}));
      throw e;
    } finally {
      stop();
    }
  };
  const paint = (libraries: LibraryDocs[]) => {
    list.innerHTML = "";
    if (!libraries.length) {
      list.appendChild(empty("No installed packages were found. Install this project's packages first."));
      return;
    }
    const waiting = libraries.filter((l) => l.indexed !== l.installed).map((l) => l.key);
    if (waiting.length > 1) {
      list.appendChild(row(button(`Store all ${waiting.length}`, notice, () => store(waiting), "primary small")));
    }
    list.appendChild(
      table(
        ["Library", "Installed", "Stored docs", ""],
        libraries.map((l) => {
          const current = l.indexed === l.installed;
          const status = !l.indexed
            ? badge("None")
            : badge(current ? `${l.parts} parts` : `For ${l.indexed}`, current ? "ok" : "warn");
          return [
            l.name,
            l.installed,
            status,
            row(
              current ? null : button(l.indexed ? "Update" : "Store", notice, () => store([l.key])),
              l.indexed
                ? button("Remove", notice, async () => paint(await call("docs.remove", { key: l.key })))
                : null
            ),
          ];
        })
      )
    );
  };
  const search = button("Search", notice, async () => {
    const found = await call("docs.search", { query: query.value });
    results.replaceChildren(
      ...found.map((f) => {
        const card = node("div", "dev-card");
        card.append(node("strong", "", f.source), node("pre", "dev-pre", f.text));
        return card;
      })
    );
    if (!found.length) results.appendChild(empty("Nothing found."));
  });
  query.onkeydown = (e) => {
    if (e.key === "Enter") search.click();
  };
  body.append(notice.root, list, node("h3", "", "Try a search"), row(query, search), results);
  paint(await call("docs.list", {}));
}

export const docsPanel: Panel = {
  id: "docs",
  title: "Library docs",
  help: "Stores the docs that come with each installed package, for its exact version. Chats in this project then use them. Works offline.",
  render,
};
