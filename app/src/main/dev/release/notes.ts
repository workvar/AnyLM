// Drafts release notes from commit messages.
const GROUPS: Array<[string, RegExp]> = [
  ["Added", /^feat/i],
  ["Fixed", /^fix/i],
  ["Changed", /^(refactor|perf|style|change)/i],
  ["Documentation", /^docs/i],
];
const HIDDEN = /^(chore|ci|build|test|release|merge\b|bump\b)/i;
const CONVENTIONAL = /^(\w+)(?:\([^)]*\))?(!)?:\s*(.+)$/;

function draftNotes(subjects: string[]): string {
  const groups = new Map<string, string[]>();
  const add = (group: string, line: string) => groups.set(group, [...(groups.get(group) || []), line]);
  for (const subject of subjects) {
    const match = CONVENTIONAL.exec(subject);
    const text = match ? match[3] : subject;
    const line = `- ${text[0].toUpperCase()}${text.slice(1)}`;
    if (match?.[2]) add("Breaking changes", line);
    else if (HIDDEN.test(subject)) continue;
    else add(GROUPS.find(([, pattern]) => match && pattern.test(match[1]))?.[0] || "Changed", line);
  }
  const order = ["Breaking changes", ...GROUPS.map(([name]) => name)];
  return order
    .filter((name) => groups.has(name))
    .map((name) => `### ${name}\n\n${groups.get(name)!.join("\n")}`)
    .join("\n\n");
}

/** Put a new entry above the older ones, below the file's title. */
function addToChangelog(existing: string | null, version: string, notes: string): string {
  const entry = `## ${version} (${new Date().toISOString().slice(0, 10)})\n\n${notes.trim()}\n`;
  if (!existing?.trim()) return `# Changelog\n\n${entry}`;
  const first = existing.search(/^## /m);
  if (first < 0) return `${existing.trimEnd()}\n\n${entry}`;
  return `${existing.slice(0, first)}${entry}\n${existing.slice(first)}`;
}

export { draftNotes, addToChangelog };
