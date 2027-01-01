// Renderer analytics bridge. Drafts are validated; invalid ones are ignored.
import { ipcMain } from "electron";
import * as settings from "../settings";
import * as analytics from "../analytics";
import { analyticsAvailable as isAnalyticsAvailable } from "../analytics/availability";
import type { AnalyticsCategory } from "../analytics";
import { env } from "../env";

const ANALYTICS_CATEGORIES = new Set<AnalyticsCategory>([
  "productUsage",
  "reliability",
  "chatEvents",
]);

function registerAnalyticsIpc(): void {
  ipcMain.handle("analytics:available", () =>
    isAnalyticsAvailable({
      gaEnabled: analytics.isEnabled(),
      clarityId: env.clarity.id,
    }),
  );

  ipcMain.handle("analytics:clarity-config", () => {
    const id = env.clarity.id || null;
    const consent = settings.read().analyticsConsent;
    return { id, enabled: Boolean(id) && consent !== false };
  });

  // Renderer → main analytics (validated; invalid drafts are ignored).
  ipcMain.handle("analytics:capture", (_e, draft) => {
    if (!draft || typeof draft !== "object") return;
    const event = (draft as { event?: unknown }).event;
    const category = (draft as { category?: unknown }).category;
    const properties = (draft as { properties?: unknown }).properties;
    if (typeof event !== "string" || !event.trim()) return;
    if (typeof category !== "string" || !ANALYTICS_CATEGORIES.has(category as AnalyticsCategory)) {
      return;
    }
    analytics.capture({
      event,
      category: category as AnalyticsCategory,
      properties:
        properties && typeof properties === "object" && !Array.isArray(properties)
          ? (properties as Record<string, unknown>)
          : undefined,
    });
  });
}

export { registerAnalyticsIpc };
