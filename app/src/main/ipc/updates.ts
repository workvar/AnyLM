// App updates.
import { ipcMain } from "electron";
import * as updater from "../updater";

function registerUpdatesIpc(): void {
  // Updates
  ipcMain.handle("update:check", () => updater.check());
  ipcMain.handle("update:download", () => updater.download());
  ipcMain.handle("update:cancel", () => updater.cancel());
  ipcMain.handle("update:install", () => updater.install());
}

export { registerUpdatesIpc };
