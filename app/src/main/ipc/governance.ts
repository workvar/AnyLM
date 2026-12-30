// Organizations, policies, usage, and background governance tasks.
import { ipcMain, dialog } from "electron";
import * as auth from "../auth";
import * as governance from "../governance";
import * as identity from "../identity";
import * as scheduler from "../scheduler";
import * as analytics from "../analytics";

function registerGovernanceIpc(): void {
  // Governance API bridge: orgs, policies, usage. Path-whitelisted.
  ipcMain.handle("gov:api", async (_e, { method, path, body }) => {
    const ok = ["/orgs", "/policies", "/usage", "/apikeys", "/invites"].some((p) =>
      String(path).startsWith(p)
    );
    if (!ok) throw new Error("Path not allowed");
    const result = await auth.request(method, path, body);
    if (method !== "GET") {
      governance.invalidate();
      // Org membership may have changed (create/join); keep identity fresh.
      if (String(path).startsWith("/orgs")) await identity.refresh();
    }
    return result;
  });
  ipcMain.handle("gov:effective", () => governance.effective(true));
  ipcMain.handle("gov:identity", () => identity.get());

  // Usage CSV export: pick a destination, fetch, save.
  ipcMain.handle("gov:export-usage", async (_e, orgId) => {
    const stamp = new Date().toISOString().slice(0, 10);
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: "Export usage report",
      defaultPath: `anylm-usage-${stamp}.csv`,
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (canceled || !filePath) return null;
    await scheduler.exportUsageCsv(orgId, filePath);
    try {
      analytics.trackFileExported({ source: "governance", feature: "usage_csv" });
    } catch {
      // never throw into IPC callers
    }
    return filePath;
  });

  // Background governance tasks (limit alerts, renewals, scheduled reports).
  scheduler.start();
}

export { registerGovernanceIpc };
