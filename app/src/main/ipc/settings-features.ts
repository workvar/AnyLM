/** Map settings patch keys to coarse feature labels for settings_updated. */
function coarseSettingsFeatures(patch: Record<string, unknown>): string | undefined {
  const map: Record<string, string> = {
    theme: "appearance",
    checkUpdatesOnLaunch: "updates",
    autoDownloadUpdates: "updates",
    installUpdatesOnQuit: "updates",
    notifyUsage: "notifications",
    notifyRenewals: "notifications",
    notifyInterventions: "notifications",
    reportFrequency: "notifications",
    analyticsConsent: "analytics",
    analytics: "analytics",
    proxyEnabled: "proxy",
    proxyPort: "proxy",
    agents: "agents",
    contextWindow: "model",
    sidebarCollapsed: "layout",
    railCollapsed: "layout",
    lastModel: "model",
    defaultUseToolsForChats: "tools",
    setupWizardCompleted: "onboarding",
    ollamaSetupDeclined: "onboarding",
    embedInstallDeclined: "onboarding",
    chromaHost: "memory",
    chromaPort: "memory",
  };
  const features = new Set<string>();
  for (const key of Object.keys(patch)) {
    const feature = map[key];
    if (feature) features.add(feature);
  }
  if (!features.size) return undefined;
  return [...features].sort().join(",");
}

export { coarseSettingsFeatures };
