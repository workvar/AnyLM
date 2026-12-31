// The hidden browser the AI tests your app with.
import { node } from "../dom.js";
import { draftChat } from "./ask-ai.js";
import { call } from "./call.js";
import type { Panel } from "./panel.js";
import { button, createNotice, empty, input, row } from "./ui.js";

const REFRESH_MS = 3000;

function paint(host: UiElement, page: BrowserState): void {
  if (!page.open) {
    host.replaceChildren(empty("No page is open."));
    return;
  }
  const picture = node("img", "dev-shot");
  picture.alt = `Screenshot of ${page.title || page.url}`;
  if (page.screenshot) picture.src = page.screenshot;
  const log = node("div", "dev-log");
  for (const entry of page.logs) log.appendChild(node("div", entry.level, `${entry.level}: ${entry.text}`));
  if (!page.logs.length) log.appendChild(empty("Nothing logged."));
  host.replaceChildren(
    node("p", "", `${page.title || "Untitled"} at ${page.url}`),
    page.screenshot ? picture : empty("The page has not drawn anything yet."),
    node("h3", "", "Console and failed requests"),
    log
  );
}

export const browserPanel: Panel = {
  id: "browser",
  title: "Browser",
  help: "AIs in this project can open your running app here, click through it, read its errors and take screenshots. Only pages on this computer open.",
  render(body) {
    const notice = createNotice();
    const url = input("http://localhost:3000", "", "Address");
    const view = node("div");
    const open = button("Open", notice, async () => {
      const page = await call("browser.open", { url: url.value || url.placeholder });
      paint(view, page);
    });
    url.onkeydown = (e) => {
      if (e.key === "Enter") open.click();
    };
    const refresh = async () => paint(view, await call("browser.state", {}));
    const close = button("Close page", notice, async () => {
      await call("browser.close", {});
      await refresh();
    });
    const ask = button(
      "Ask AI to test the app",
      notice,
      () =>
        draftChat({
          title: "Test the app in the browser",
          prompt:
            "Test this app in the browser. Start it if it is not running, open it, try the main things a user " +
            "would do, and check for errors. Then list what works and what is broken. Do not change any code.",
        }),
      "primary small"
    );
    body.append(row(url, open, close, ask), notice.root, view);
    void refresh().catch((e) => notice.fail(e));
    const timer = setInterval(() => {
      // Hidden tabs have no size; do not take pictures nobody sees.
      if (body.offsetParent) void refresh().catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(timer);
  },
};
