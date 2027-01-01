// The Browser panel: the page the AI is testing, its picture and its log.
import type { DevHandlers } from "../types";
import * as sessions from "./sessions";

async function stateOf(projectId: string): Promise<BrowserState> {
  const browser = sessions.current(projectId);
  if (!browser) return { open: false, url: "", title: "", logs: [], screenshot: null };
  await sessions.capture(browser).catch(() => {});
  const { webContents } = browser.win;
  return {
    open: true,
    url: webContents.getURL(),
    title: webContents.getTitle(),
    logs: browser.logs,
    screenshot: browser.screenshot,
  };
}

const handlers: DevHandlers = {
  "browser.open": async ({ project }, { url }) => {
    await sessions.navigate(project.id, String(url || "").trim());
    return stateOf(project.id);
  },
  "browser.state": ({ project }) => stateOf(project.id),
  "browser.close": ({ project }) => sessions.close(project.id),
};

export { handlers };
