const FENCE = '```suggestions';
const MAX_SUGGESTIONS = 3;

/**
 * Splits a model answer into the visible body and the follow-up suggestions
 * from its trailing ```suggestions block. An unclosed block (still streaming)
 * is hidden from the body and yields no suggestions yet.
 */
export function parseSuggestions(text: string): { body: string; suggestions: string[] } {
  const start = text.lastIndexOf(FENCE);
  if (start === -1) {
    // While streaming, the fence may arrive in pieces ("```sugg"): hide it.
    const lastLineStart = text.lastIndexOf('\n') + 1;
    const lastLine = text.slice(lastLineStart);
    if (lastLine.length >= 4 && FENCE.startsWith(lastLine)) {
      return { body: text.slice(0, lastLineStart).trim(), suggestions: [] };
    }
    return { body: text.trim(), suggestions: [] };
  }

  const body = text.slice(0, start).trim();
  const afterFence = text.slice(start + FENCE.length);
  const end = afterFence.indexOf('```');
  if (end === -1) return { body, suggestions: [] };

  const suggestions = afterFence
    .slice(0, end)
    .split('\n')
    .map((line) => line.trim().replace(/^(-|\*|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
    .slice(0, MAX_SUGGESTIONS);

  return { body, suggestions };
}
