// Which tools the model may call this turn.
import { documentToolDefs } from "../documents/auto-tools";
import * as skillsRegistry from "../skills/registry";
import * as toolsRegistry from "../tools/registry";
import { NAMES as BROWSER_TOOLS } from "../dev/browser/tool-defs";
import { stored as storedDocs } from "../dev/docs/search";
import { isProjectCodingIntent } from "../project-coding/intent";
import type { Turn } from "./types";

interface Tooling {
  toolDefs: OllamaToolDef[] | null;
  skillToolAllow: Set<string> | null;
}

const BROWSER_WORDS =
  /\b(browser|localhost|web ?(site|page|app)|page|screen(shot)?|ui|front-?end|button|form|click|console)\b/i;

/** Every extra tool costs a small model attention, so offer these when useful. */
function fitsTurn(turn: Turn, name: string): boolean {
  if (!toolsRegistry.isProjectOnly(name)) return true;
  if (!turn.project) return false;
  if (!BROWSER_TOOLS.has(name)) return storedDocs(turn.project.id).length > 0;
  // Asked about earlier in the chat counts too: "now try it" follows up.
  const asked = turn.messages.filter((m) => m.role === "user").map((m) => m.content);
  return asked.some((text) => BROWSER_WORDS.test(text) || isProjectCodingIntent(text));
}

function resolveTools(turn: Turn, wantsDocument: boolean): Tooling {
  const base = toolsRegistry.ollamaTools().filter((d) => fitsTurn(turn, d.function.name));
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
