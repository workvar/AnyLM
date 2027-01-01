// The icon of each Dev tool and Model studio screen, in the side bar and on its tab.
import { STUDIO_ICONS } from "../ml/icons.js";

const ICONS: Record<string, string> = {
  tasks: "checklist",
  edits: "diff",
  rules: "law",
  evals: "beaker",
  architecture: "type-hierarchy",
  coverage: "shield",
  trace: "debug-stackframe",
  browser: "globe",
  requests: "send",
  database: "database",
  setup: "pass",
  packages: "package",
  docs: "book",
  release: "rocket",
};

export const toolIcon = (id: string): string => ICONS[id] || STUDIO_ICONS[id] || "tools";
