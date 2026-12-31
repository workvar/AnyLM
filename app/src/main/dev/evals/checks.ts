// Scores a reply against the text it must and must not contain.
function linesIn(text: string): string[] {
  return String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

/** A line written as /pattern/flags is a pattern; anything else is plain text. */
function matches(reply: string, check: string): boolean {
  const pattern = /^\/(.+)\/([imsu]*)$/.exec(check);
  if (!pattern) return reply.toLowerCase().includes(check.toLowerCase());
  try {
    return new RegExp(pattern[1], pattern[2]).test(reply);
  } catch {
    throw new Error(`${check} is not a valid pattern`);
  }
}

function score(reply: string, test: EvalCase): { passed: number; total: number; failed: string[] } {
  const must = linesIn(test.mustInclude);
  const mustNot = linesIn(test.mustNotInclude);
  const failed = [
    ...must.filter((check) => !matches(reply, check)).map((check) => `Missing: ${check}`),
    ...mustNot.filter((check) => matches(reply, check)).map((check) => `Should not contain: ${check}`),
  ];
  const total = must.length + mustNot.length;
  return { passed: total - failed.length, total, failed };
}

export { linesIn, score };
