// Eagerly register the AWC UI (Material Design 3) components used by the
// desktop chrome. Bundled into dist/renderer/js/awc-boot.js at build time so
// the file:// renderer does not need bare package resolution.
import "@awc-ui/core/css/tokens.css";
import "@awc-ui/core/components/md-card";
import "@awc-ui/core/components/md-divider";
import "@awc-ui/core/components/md-list";
import "@awc-ui/core/components/md-list-item";
import "@awc-ui/core/components/md-dialog";
import "@awc-ui/core/components/md-switch";
import "@awc-ui/core/components/md-tabs";
import "@awc-ui/core/components/md-tab";
import "@awc-ui/core/components/md-snackbar";
import "@awc-ui/core/components/md-fab";
import "@awc-ui/core/components/md-navigation-rail";
import "@awc-ui/core/components/md-navigation-rail-tab";
import "@awc-ui/core/components/md-app-bar";
import "@awc-ui/core/components/md-toolbar";
import "@awc-ui/core/components/md-badge";
import "@awc-ui/core/components/md-status-dot";

// These only re-export a shared chunk, which the bundler drops from a bare import,
// so they are registered by calling them. Defining one twice is harmless.
import { defineCustomElement as defineTextField } from "@awc-ui/core/components/md-text-field";
import { defineCustomElement as defineChip } from "@awc-ui/core/components/md-chip";
import { defineCustomElement as defineProgressIndicator } from "@awc-ui/core/components/md-progress-indicator";
import { defineCustomElement as defineAvatar } from "@awc-ui/core/components/md-avatar";
import { defineCustomElement as defineMenu } from "@awc-ui/core/components/md-menu";
import { defineCustomElement as defineMenuItem } from "@awc-ui/core/components/md-menu-item";
import { defineCustomElement as defineButton } from "@awc-ui/core/components/md-button";
import { defineCustomElement as defineIconButton } from "@awc-ui/core/components/md-icon-button";

for (const define of [
  defineTextField,
  defineChip,
  defineProgressIndicator,
  defineAvatar,
  defineMenu,
  defineMenuItem,
  defineButton,
  defineIconButton,
]) {
  define();
}
