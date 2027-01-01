// Bringing the app's window forward, from anywhere in the main process.
//
// Several flows end somewhere other than the app: a system notification, a
// browser tab finishing an OAuth callback. All of them need the same "get the
// user back here" behaviour, so it lives in one place.
import { BrowserWindow } from "electron";

/** Windows the user never sees, such as the test browser. */
const background = new WeakSet<BrowserWindow>();

export function markBackground(win: BrowserWindow): void {
  background.add(win);
}

/** The app's own window, if it is open. */
export function appWindow(): BrowserWindow | undefined {
  return BrowserWindow.getAllWindows().find((win) => !background.has(win));
}

export function focusWindow(): boolean {
  const win = appWindow();
  if (!win || win.isDestroyed()) return false;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  return true;
}
