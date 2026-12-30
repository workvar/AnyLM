// Settings, app info, and the application menu.
import { app, ipcMain } from "electron";
import * as settings from "../settings";
import * as updater from "../updater";
import * as identity from "../identity";
import * as proxy from "../proxy/server";
import * as appMenu from "../menu";
import * as analytics from "../analytics";
import { coarseSettingsFeatures } from "./settings-features";

function registerSettingsIpc(): void {
  // Settings
  ipcMain.on("menu:set-context", (_e, ctx) => {
    appMenu.setContext(ctx && typeof ctx === "object" ? ctx : {});
  });

  ipcMain.handle("settings:get", () => settings.read());
  ipcMain.handle("settings:set", (_e, patch) => {
    const next = settings.write(patch);
    // Keep the live updater in step with the install-on-quit preference.
    if ("installUpdatesOnQuit" in patch) updater.applyPreferences();
    // Apply proxy changes immediately rather than at next launch.
    if ("proxyEnabled" in patch || "proxyPort" in patch) {
      proxy.stop();
      if (next.proxyEnabled) proxy.start(next.proxyPort);
    }
    if (patch && typeof patch === "object" && "analyticsConsent" in patch) {
      const consent = next.analyticsConsent;
      if (typeof consent === "boolean") {
        analytics.trackConsentSet(consent);
        if (consent === true) {
          const uid = identity.get().userId;
          if (uid) analytics.identify(uid);
        }
      }
    }
    if (patch && typeof patch === "object") {
      const feature = coarseSettingsFeatures(patch as Record<string, unknown>);
      if (feature) analytics.trackSettingsUpdated({ feature });
    }
    return next;
  });
  ipcMain.handle("app:version", () => app.getVersion());
  // Sync: preload reads this while building window.api (app is main-only).
  ipcMain.on("app:isPackaged", (event) => {
    event.returnValue = app.isPackaged;
  });
}

export { registerSettingsIpc };
