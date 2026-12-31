// Hidden browser windows for testing a project's running app, one per project.
// They can only open pages on this computer and keep nothing after closing.
import { BrowserWindow, session as sessions } from "electron";
import { markBackground } from "../../window";
import { WORLD } from "./page";

const SIZE = { width: 1280, height: 800 };
const LOAD_MS = 20_000;
const IDLE_MS = 15 * 60_000;
const MAX_LOGS = 200;

interface TestBrowser {
  win: BrowserWindow;
  logs: BrowserLog[];
  screenshot: string | null;
  idle: NodeJS.Timeout | null;
}

const open = new Map<string, TestBrowser>();

function isLocal(address: string): boolean {
  if (address === "about:blank") return true;
  if (!URL.canParse(address)) return false;
  const { protocol, hostname } = new URL(address);
  if (protocol !== "http:" && protocol !== "https:") return false;
  return /^(localhost|.+\.localhost|127(\.\d+){3}|\[::1\])$/.test(hostname);
}

function log(browser: TestBrowser, level: string, text: string): void {
  browser.logs.push({ level, text: text.slice(0, 1000) });
  if (browser.logs.length > MAX_LOGS) browser.logs.shift();
}

/** Stop navigations that would leave this computer. */
function stayLocal(browser: TestBrowser): void {
  const { webContents } = browser.win;
  const check = (event: Electron.Event, url: string) => {
    if (isLocal(url)) return;
    event.preventDefault();
    log(browser, "blocked", `Did not open ${url}, which is not on this computer`);
  };
  webContents.on("will-frame-navigate", (event) => check(event, event.url));
  webContents.on("will-redirect", (event) => check(event, event.url));
  webContents.setWindowOpenHandler(({ url }) => {
    if (isLocal(url)) void webContents.loadURL(url).catch(() => {});
    else log(browser, "blocked", `Did not open ${url}, which is not on this computer`);
    return { action: "deny" };
  });
}

function collectLogs(browser: TestBrowser): void {
  const { webContents } = browser.win;
  webContents.on("console-message", ({ level, message }) => {
    // Electron's own advice about the window, not something the page did.
    if (!/^%cElectron Security Warning/.test(message)) log(browser, level, message);
  });
  webContents.on("render-process-gone", (_e, { reason }) => log(browser, "error", `The page crashed (${reason})`));
  const { webRequest } = webContents.session;
  webRequest.onCompleted((details) => {
    if (details.statusCode >= 400) log(browser, "error", `${details.method} ${details.url} replied ${details.statusCode}`);
  });
  webRequest.onErrorOccurred((details) => {
    if (details.error !== "net::ERR_ABORTED") log(browser, "error", `${details.method} ${details.url} failed: ${details.error}`);
  });
}

function create(projectId: string): TestBrowser {
  // No "persist:" prefix, so cookies and storage stay in memory.
  const partition = `test-browser-${projectId}-${Date.now()}`;
  const storage = sessions.fromPartition(partition);
  storage.setPermissionRequestHandler((_wc, _permission, allow) => allow(false));
  storage.on("will-download", (event) => event.preventDefault());
  const win = new BrowserWindow({
    ...SIZE,
    show: false,
    webPreferences: {
      partition,
      offscreen: true, // paints without ever being shown, so screenshots work
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      disableDialogs: true,
    },
  });
  markBackground(win);
  win.webContents.setAudioMuted(true);
  const browser: TestBrowser = { win, logs: [], screenshot: null, idle: null };
  stayLocal(browser);
  collectLogs(browser);
  win.on("closed", () => {
    if (browser.idle) clearTimeout(browser.idle);
    if (open.get(projectId) === browser) open.delete(projectId);
  });
  open.set(projectId, browser);
  return browser;
}

/** The project's browser; also restarts the timer that closes idle ones. */
function current(projectId: string): TestBrowser | null {
  const browser = open.get(projectId) || null;
  if (browser) {
    if (browser.idle) clearTimeout(browser.idle);
    browser.idle = setTimeout(() => close(projectId), IDLE_MS);
  }
  return browser;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Wait for loading to finish, and a moment for the page to draw itself. */
async function settle(browser: TestBrowser): Promise<void> {
  await delay(300);
  const until = Date.now() + LOAD_MS;
  while (!browser.win.isDestroyed() && browser.win.webContents.isLoading() && Date.now() < until) {
    await delay(100);
  }
  await delay(200);
}

async function navigate(projectId: string, address: string): Promise<TestBrowser> {
  const url = /^[a-z]+:\/\//i.test(address) ? address : `http://${address}`;
  if (!isLocal(url)) {
    throw new Error("the test browser only opens pages on this computer, such as http://localhost:3000");
  }
  if (!open.has(projectId)) create(projectId);
  const browser = current(projectId)!;
  browser.logs = [];
  const failure = await Promise.race([
    browser.win.webContents.loadURL(url).then(() => null, (e: Error) => e),
    delay(LOAD_MS).then(() => null),
  ]);
  if (failure && /ERR_CONNECTION_REFUSED/.test(failure.message)) {
    throw new Error(`nothing is running at ${new URL(url).host}; start the app first`);
  }
  if (failure && !/ERR_ABORTED/.test(failure.message)) throw new Error(`the page did not load: ${failure.message}`);
  await settle(browser);
  return browser;
}

function inPage<T>(browser: TestBrowser, code: string): Promise<T> {
  return browser.win.webContents.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]) as Promise<T>;
}

async function capture(browser: TestBrowser): Promise<Buffer> {
  const image = await browser.win.webContents.capturePage();
  if (image.isEmpty()) throw new Error("the page has not drawn anything yet");
  browser.screenshot = image.resize({ width: SIZE.width }).toDataURL();
  return image.toPNG();
}

function close(projectId: string): boolean {
  const browser = open.get(projectId);
  browser?.win.destroy();
  open.delete(projectId);
  return !!browser;
}

function closeAll(): void {
  for (const id of [...open.keys()]) close(id);
}

export { navigate, current, settle, inPage, capture, close, closeAll };
export type { TestBrowser };
