// Runs the browser tools the model calls to test the app it is building.
import * as fs from "fs";
import * as path from "path";
import { describeImage } from "../../extract/image";
import * as projects from "../../store";
import { READ, clickScript, typeScript } from "./page";
import * as sessions from "./sessions";

async function report(browser: sessions.TestBrowser): Promise<string> {
  const page = await sessions.inPage<{ text: string; controls: string[] }>(browser, READ);
  const { webContents } = browser.win;
  const errors = browser.logs.filter((l) => l.level === "error" || l.level === "blocked").map((l) => `- ${l.text}`);
  // Keeps the panel's picture current; the reply does not depend on it.
  await sessions.capture(browser).catch(() => {});
  return [
    `Page: ${webContents.getTitle()} (${webContents.getURL()})`,
    errors.length ? `Errors:\n${errors.slice(-20).join("\n")}` : "Errors: none",
    `Controls:\n${page.controls.join("\n") || "(none)"}`,
    `Text:\n${page.text || "(empty page)"}`,
  ].join("\n\n");
}

const PROBLEMS: Record<string, string> = {
  gone: "Error: that control is no longer on the page. Use a number from the last result.",
  disabled: "Error: that control is disabled.",
  "no option": "Error: the list has no such option.",
  "not a field": "Error: that control is not a field; use browser_click.",
};

async function act(browser: sessions.TestBrowser, code: string): Promise<string> {
  const outcome = await sessions.inPage<string>(browser, code).catch((e: Error) => {
    // Clicking a link can end the page before the script replies.
    if (browser.win.webContents.isLoading()) return "ok";
    throw e;
  });
  if (PROBLEMS[outcome]) return PROBLEMS[outcome];
  await sessions.settle(browser);
  return report(browser);
}

async function screenshot(projectId: string, browser: sessions.TestBrowser, model: string): Promise<string> {
  const png = await sessions.capture(browser);
  const root = projects.get(projectId)?.folderPath;
  if (!root) return "Error: the project has no folder";
  const dir = path.join(root, ".anylm", "screenshots");
  fs.mkdirSync(dir, { recursive: true });
  const ignore = path.join(root, ".anylm", ".gitignore");
  if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, "screenshots/\n");
  const name = `${new Date().toISOString().replace(/[:.]/g, "-")}.png`;
  fs.writeFileSync(path.join(dir, name), png);
  const saved = `Saved as .anylm/screenshots/${name}.`;
  try {
    return `${saved}\n\nWhat it shows:\n${await describeImage(png, model)}`;
  } catch (e) {
    return `${saved} It could not be described: ${(e as Error).message}.`;
  }
}

async function execute(name: string, args: any, projectId: string | null, model: string): Promise<string> {
  if (!projectId) return "Error: the test browser is only available inside a project";
  if (name === "browser_open") return report(await sessions.navigate(projectId, String(args.url || "").trim()));
  const browser = sessions.current(projectId);
  if (!browser) return "Error: no page is open. Call browser_open first.";
  if (name === "browser_screenshot") return screenshot(projectId, browser, model);
  const number = Math.round(Number(String(args.number).replace(/[^\d]/g, "")));
  if (!number) return "Error: number required, from the list of controls";
  browser.logs = [];
  if (name === "browser_click") return act(browser, clickScript(number));
  const submit = /^(yes|true|1)$/i.test(String(args.submit ?? ""));
  return act(browser, typeScript(number, String(args.text ?? ""), submit));
}

export { execute };
