// Working folder, tools, skills, connectors, and standing tool grants.
import { ipcMain } from "electron";
import * as auth from "../auth";
import * as toolsRegistry from "../tools/registry";
import * as skillsRegistry from "../skills/registry";
import * as workspace from "../workspace";
import * as toolGrants from "../tool-grants";
import * as analytics from "../analytics";

function registerToolsIpc(): void {
  // Working folder for file tools
  ipcMain.handle("workspace:get", () => workspace.get());
  ipcMain.handle("workspace:pick", () => workspace.pick());
  ipcMain.handle("workspace:clear", () => {
    workspace.clear();
    return true;
  });

  // Tools (model function calling)
  ipcMain.handle("tools:list", () => toolsRegistry.list());
  ipcMain.handle("tools:save", (_e, tool) => toolsRegistry.save(tool));
  ipcMain.handle("tools:delete", (_e, id) => toolsRegistry.remove(id));
  ipcMain.handle("tools:toggle", (_e, { id, enabled }) => {
    const result = toolsRegistry.toggle(id, enabled);
    try {
      analytics.trackFeatureUsed("tools_toggled");
    } catch {
      // never throw into IPC callers
    }
    return result;
  });
  // Skills (instruction + tool bundles, incl. Google Calendar / Outlook)
  ipcMain.handle("skills:list", () => skillsRegistry.list());
  ipcMain.handle("skills:save", (_e, skill) => skillsRegistry.save(skill));
  ipcMain.handle("skills:delete", (_e, id) => skillsRegistry.remove(id));
  ipcMain.handle("skills:toggle", (_e, { id, enabled }) => skillsRegistry.toggle(id, enabled));
  // Connector status for the Skills view (connected / configured flags).
  ipcMain.handle("skills:connectors", () => auth.request("GET", "/connectors"));
  // Connect flow: connectors.connect() opens the browser and waits on a
  // loopback callback (PKCE). No deep-link wait needed.
  ipcMain.handle("skills:connect", async (_e, provider) => {
    await auth.request("POST", `/connectors/${provider}/start`);
    return auth.request("GET", "/connectors");
  });
  ipcMain.handle("skills:disconnect", async (_e, provider) => {
    await auth.request("DELETE", `/connectors/${provider}`);
    return auth.request("GET", "/connectors");
  });
  ipcMain.handle("grants:list", (_e, projectId) => toolGrants.listFor(projectId));
  ipcMain.handle("grants:revoke", (_e, projectId) => {
    toolGrants.revokeAll(projectId);
    return true;
  });
}

export { registerToolsIpc };
