import type { UIMessage } from 'ai';

export type Source = { n: number; url: string; title: string };

function hostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/** Numbered, de-duplicated web sources taken only from the message's source parts. */
export function getSources(message: UIMessage): Source[] {
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const part of message.parts) {
    if (part.type !== 'source-url' || seen.has(part.url)) continue;
    seen.add(part.url);
    sources.push({ n: sources.length + 1, url: part.url, title: part.title || hostname(part.url) });
  }
  return sources;
}
