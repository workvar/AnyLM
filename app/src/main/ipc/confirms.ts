// Confirmations kept on disk after the turn that asked for them has ended.
import { ipcMain } from "electron";
import * as pendingConfirmStore from "../pending-confirms";
import { resumeConfirm } from "../confirm-resume";

function registerConfirmsIpc(): void {
  // Persisted confirmations: survive an app quit or an unanswered timeout, and
  // are offered again when the conversation they belong to is reopened.
  ipcMain.handle("confirms:save", (_e, record) => pendingConfirmStore.save(record));
  ipcMain.handle("confirms:remove", (_e, token) => {
    pendingConfirmStore.remove(token);
    return true;
  });
  ipcMain.handle("confirms:for-key", (_e, key) => pendingConfirmStore.forKey(key));
  ipcMain.handle("confirms:resume", async (_e, token) => {
    const record = pendingConfirmStore.get(token);
    if (!record) return { ok: false, output: "This request is no longer available.", files: [] };
    const result = await resumeConfirm(record);
    // Keep the offer only if it failed — a completed call must not run twice.
    if (result.ok) pendingConfirmStore.remove(token);
    return result;
  });
}

export { registerConfirmsIpc };
