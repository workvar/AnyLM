// Finds the passages of a project's files that match a question, and writes
// them into the system prompt.
import * as chroma from "../chroma";

const TOP_K = 4;
// Same reasoning as memory.ts: nearest-neighbour is not the same as relevant.
const MIN_SCORE = 0.4;

// Retrieve the top-k chunks across a project's references for a query.
// Returns [{ name, section, text, score }]. Empty when retrieval is unavailable.
async function retrieve(project, query) {
  const res = await chroma.queryText(chroma.PROJECT_CONTEXT, query, TOP_K, { projectId: project.id });
  return res
    .filter((r) => r.score >= MIN_SCORE)
    .map((r) => ({
      name: r.metadata.name || "reference",
      section: r.metadata.section || "",
      text: r.text,
      score: r.score,
    }));
}

// System prompt from instructions plus retrieved passages.
function buildSystemPrompt(project, retrieved) {
  const parts = [];
  if (project.instructions && project.instructions.trim()) {
    parts.push(`Project instructions:\n${project.instructions.trim()}`);
  }
  if (retrieved && retrieved.length) {
    const blocks = retrieved
      .map((r, i) => `[${i + 1}] from "${r.name}"${r.section ? ` (${r.section})` : ""}\n${r.text}`)
      .join("\n\n");
    parts.push(
      `Relevant excerpts from the project's reference material. Use them when answering ` +
        `and cite the source name when you rely on one.\n\n${blocks}`
    );
  }
  return parts.join("\n\n---\n\n");
}

// Fallback when retrieval returns nothing: use stored summaries.
function buildSummaryPrompt(project) {
  const parts = [];
  if (project.instructions && project.instructions.trim()) {
    parts.push(`Project instructions:\n${project.instructions.trim()}`);
  }
  const ctxs = project.contexts || [];
  if (ctxs.length) {
    const blocks = ctxs.map((c, i) => `[${i + 1}] ${c.name}\n${c.summary || ""}`).join("\n\n");
    parts.push(`Project reference summaries (use when relevant):\n\n${blocks}`);
  }
  return parts.join("\n\n---\n\n");
}

export { retrieve, buildSystemPrompt, buildSummaryPrompt };
