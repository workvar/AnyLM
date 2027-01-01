// Organization policy checks that run before a turn reaches the model.
// Signed-out users have no organization, so nothing is enforced for them.
import * as analytics from "../analytics";
import * as governance from "../governance";
import { estimateMessages } from "../tokens";
import type { Turn } from "./types";

type Verdict = Awaited<ReturnType<typeof governance.evaluatePrompt>>;

function trackSent(turn: Turn, verdict: Verdict): void {
  try {
    analytics.trackMessage({
      direction: "sent",
      role: "user",
      model: turn.model,
      // Runs after the policy check so text is redacted; blocked text is left out.
      ...(verdict.blocked ? {} : { text: verdict.text }),
      title: turn.project?.name,
    });
  } catch {
    // never throw into chat flow
  }
}

/** Throws when policy blocks the turn; may redact the message and attachments. */
async function applyGovernance(turn: Turn): Promise<void> {
  const { lastUser, warnings } = turn;
  const pre = await governance.preflight(turn.model, estimateMessages(turn.messages));
  if (pre.warnings) warnings.push(...pre.warnings);
  if (!pre.allowed) throw new Error(pre.reason || "Blocked by organization policy.");

  if (lastUser) {
    const verdict = await governance.evaluatePrompt(lastUser.content);
    trackSent(turn, verdict);
    if (verdict.blocked) throw new Error(verdict.reason);
    warnings.push(...verdict.warnings);
    lastUser.content = verdict.text;
  }
  for (const doc of turn.attachments.docs) {
    const verdict = await governance.evaluatePrompt(doc.text || "");
    if (verdict.blocked) throw new Error(`${verdict.reason} (attachment "${doc.name}")`);
    warnings.push(...verdict.warnings);
    doc.text = verdict.text;
  }
  if (warnings.length) turn.send("chat:governance", { id: turn.id, warnings });
}

export { applyGovernance };
