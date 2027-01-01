// Rough token estimate (about 4 characters per token), used wherever Ollama
// has not reported real counts yet.
function estimateText(text: string | null | undefined): number {
  return Math.round((text ? text.length : 0) / 4);
}

function estimateMessages(messages: Array<{ content?: string }>): number {
  const chars = messages.reduce((n, m) => n + (m.content ? m.content.length : 0), 0);
  return Math.round(chars / 4);
}

export { estimateText, estimateMessages };
