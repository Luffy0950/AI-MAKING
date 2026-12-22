import type { UIMessage } from 'ai';
import type { SourceKind } from './research';

export type Source = { n: number; url: string; title: string; site?: string; kind?: SourceKind; checked?: string };

function hostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

type Found = { url: string; title?: string; n?: number; site?: string; kind?: SourceKind; checked?: string };

/** URLs from one message part: a source-url part, or the results of a finished web_search tool call. */
function foundIn(part: UIMessage['parts'][number]): Found[] {
  if (part.type === 'source-url') return [{ url: part.url, title: part.title }];
  if (part.type !== 'tool-web_search') return [];
  const p = part as { state?: string; output?: { results?: unknown } };
  if (p.state !== 'output-available' || !Array.isArray(p.output?.results)) return [];
  return (p.output.results as Found[]).filter((r) => r && typeof r.url === 'string');
}

/**
 * De-duplicated web sources taken only from real search results, never from model text. Results the search
 * numbered keep their number (the AI cites them as [n]); others are numbered after them.
 */
export function getSources(message: UIMessage): Source[] {
  const found = message.parts.flatMap(foundIn);
  const byUrl = new Map<string, Source>();
  let next = Math.max(0, ...found.map((f) => (typeof f.n === 'number' ? f.n : 0)));
  for (const f of found) {
    if (byUrl.has(f.url)) continue;
    const n = typeof f.n === 'number' ? f.n : ++next;
    const s: Source = { n, url: f.url, title: f.title || hostname(f.url) };
    if (f.site) s.site = f.site;
    if (f.kind) s.kind = f.kind;
    if (f.checked) s.checked = f.checked;
    byUrl.set(f.url, s);
  }
  return [...byUrl.values()].sort((a, b) => a.n - b.n);
}
