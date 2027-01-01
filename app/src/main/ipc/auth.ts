// Sign-in, sign-out, and the current user. Signing in is optional.
import { ipcMain } from "electron";
import * as auth from "../auth";
import * as governance from "../governance";
import * as identity from "../identity";
import * as analytics from "../analytics";
import { maybeIdentifyAfterAuth, maybeResetOnLogout } from "./analytics-identity";
import { coarseAuthErrorCode } from "./error-codes";

function registerAuthIpc(): void {
  // Auth
  ipcMain.handle("auth:register", async (_e, { email, password, name }) => {
    try {
      const user = await auth.register(email, password, name);
      await identity.refresh(user);
      maybeIdentifyAfterAuth(user);
      analytics.trackUserSignedUp();
      return user;
    } catch (e) {
      analytics.trackAuthenticationFailed({
        operation: "register",
        error_type: coarseAuthErrorCode(e),
      });
      throw e;
    }
  });
  ipcMain.handle("auth:login", async (_e, { email, password }) => {
    try {
      const user = await auth.login(email, password);
      await identity.refresh(user);
      maybeIdentifyAfterAuth(user);
      analytics.trackUserLoggedIn();
      return user;
    } catch (e) {
      analytics.trackAuthenticationFailed({
        operation: "login",
        error_type: coarseAuthErrorCode(e),
      });
      throw e;
    }
  });
  ipcMain.handle("auth:oauth", async (_e, provider) => {
    try {
      const user = await auth.oauth(provider);
      await identity.refresh(user);
      maybeIdentifyAfterAuth(user);
      analytics.trackUserLoggedIn();
      return user;
    } catch (e) {
      analytics.trackAuthenticationFailed({
        operation: "oauth",
        error_type: coarseAuthErrorCode(e),
      });
      throw e;
    }
  });
  ipcMain.handle("auth:logout", () => {
    analytics.trackUserLoggedOut();
    maybeResetOnLogout();
    identity.clear();
    governance.invalidate();
    return auth.logout();
  });
  ipcMain.handle("auth:me", async () => {
    if (!auth.loadTokens()) return null;
    try {
      const user = await auth.me();
      await identity.refresh(user);
      maybeIdentifyAfterAuth(user);
      return user;
    } catch {
      return null;
    }
  });
}

export { registerAuthIpc };
