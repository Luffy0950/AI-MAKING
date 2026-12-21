export type SearchResult = { title: string; url: string; content: string };
export type SearchOutput = { results: SearchResult[]; error?: string };

export const SEARCH_LIMIT_MESSAGE = 'Web search free limit reached for this month. Answering without web sources.';
export const SEARCH_KEY_MESSAGE = 'Web search key is missing or invalid. Check TAVILY_API_KEY in .env.local.';

const ENDPOINT = 'https://api.tavily.com/search';
const MAX_RESULTS = 5;
const MAX_CONTENT = 1000;

function hostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/** Turns Tavily's JSON into clean results, dropping anything without a URL. */
export function parseTavilyResponse(json: unknown): SearchResult[] {
  const results = (json as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  return results.flatMap((r) => {
    const item = r as { title?: unknown; url?: unknown; content?: unknown } | null;
    if (!item || typeof item.url !== 'string' || !item.url) return [];
    const title = typeof item.title === 'string' && item.title ? item.title : hostname(item.url);
    const content = typeof item.content === 'string' ? item.content.slice(0, MAX_CONTENT) : '';
    return [{ title, url: item.url, content }];
  });
}

/** Searches the web with Tavily. Never throws: failures come back as `error` so the AI can still answer. */
export async function tavilySearch(query: string, apiKey: string, fetchImpl: typeof fetch = fetch): Promise<SearchOutput> {
  try {
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ query, max_results: MAX_RESULTS, search_depth: 'basic' }),
    });
    if (res.status === 429 || res.status === 432 || res.status === 433) return { results: [], error: SEARCH_LIMIT_MESSAGE };
    if (res.status === 401 || res.status === 403) return { results: [], error: SEARCH_KEY_MESSAGE };
    if (!res.ok) return { results: [], error: `Web search failed (HTTP ${res.status}).` };
    return { results: parseTavilyResponse(await res.json()) };
  } catch {
    return { results: [], error: 'Web search failed (network error).' };
  }
}
