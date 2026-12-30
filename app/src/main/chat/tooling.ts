// Which tools the model may call this turn.
import { documentToolDefs } from "../documents/auto-tools";
import * as skillsRegistry from "../skills/registry";
import * as toolsRegistry from "../tools/registry";
import type { Turn } from "./types";

interface Tooling {
  toolDefs: OllamaToolDef[] | null;
  skillToolAllow: Set<string> | null;
}

function resolveTools(turn: Turn, wantsDocument: boolean): Tooling {
  const base = toolsRegistry.ollamaTools();
  if (turn.useTools) {
    // Enabled skills contribute their tools alongside the global registry.
    const seen = new Set(base.map((d) => d.function.name));
    const fromSkills = skillsRegistry
      .ollamaTools(turn.skillOverrides)
      .filter((d) => !seen.has(d.function.name));
    return {
      toolDefs: [...base, ...fromSkills],
      skillToolAllow: skillsRegistry.customToolNames(turn.skillOverrides),
    };
  }
  // Tools are off, but "create a PDF" still needs the document tools.
  return { toolDefs: wantsDocument ? documentToolDefs(base) : null, skillToolAllow: null };
}

export { resolveTools };
