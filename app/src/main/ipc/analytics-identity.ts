// Ties the analytics identity to sign-in state. Nothing here may throw.
import * as analytics from "../analytics";
import * as identity from "../identity";
import * as settings from "../settings";

/** Post-auth identify when consent is granted; never throws. */
function maybeIdentifyAfterAuth(user?: AuthUser | null): void {
  try {
    if (settings.read().analyticsConsent !== true) return;
    const uid = user?.id ?? identity.get().userId;
    if (uid) analytics.identify(uid);
  } catch {
    // never throw into IPC callers
  }
}

/** Clear analytics identity on logout; never throws. */
function maybeResetOnLogout(): void {
  try {
    analytics.reset();
  } catch {
    // never throw into IPC callers
  }
}

export { maybeIdentifyAfterAuth, maybeResetOnLogout };
