// Approved project rules, as a block for the system prompt.
import * as items from "../items";

function rulesBlock(projectId: string): string {
  const active = items.list<ProjectRule>(projectId, "rule").filter((r) => r.status === "active");
  if (!active.length) return "";
  return `Project rules. Always follow them:\n${active.map((r) => `- ${r.text}`).join("\n")}`;
}

export { rulesBlock };
