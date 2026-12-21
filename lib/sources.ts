import type { UIMessage } from 'ai';

export type Source = { n: number; url: string; title: string };

function hostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

type Found = { url: string; title?: string };

/** URLs from one message part: a source-url part, or the results of a finished web_search tool call. */
function foundIn(part: UIMessage['parts'][number]): Found[] {
  if (part.type === 'source-url') return [{ url: part.url, title: part.title }];
  if (part.type !== 'tool-web_search') return [];
  const p = part as { state?: string; output?: { results?: unknown } };
  if (p.state !== 'output-available' || !Array.isArray(p.output?.results)) return [];
  return (p.output.results as Found[]).filter((r) => r && typeof r.url === 'string');
}

/** Numbered, de-duplicated web sources taken only from real search results, never from model text. */
export function getSources(message: UIMessage): Source[] {
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const { url, title } of message.parts.flatMap(foundIn)) {
    if (seen.has(url)) continue;
    seen.add(url);
    sources.push({ n: sources.length + 1, url, title: title || hostname(url) });
  }
  return sources;
}
