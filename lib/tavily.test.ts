import { it, expect, vi } from 'vitest';
import { parseTavilyResponse, tavilySearch, SEARCH_LIMIT_MESSAGE, SEARCH_KEY_MESSAGE } from './tavily';

it('keeps only results with a url, trimming content', async () => {
  const json = {
    results: [
      { title: 'Next.js 16', url: 'https://nextjs.org/blog', content: 'x'.repeat(2000) },
      { title: 'no url' },
      null,
      { url: 'https://b.com' },
    ],
  };
  const out = parseTavilyResponse(json);
  expect(out.map((r) => r.url)).toEqual(['https://nextjs.org/blog', 'https://b.com']);
  expect(out[0].content.length).toBe(1000);
  expect(out[1].title).toBe('b.com');
});

it('returns [] for a malformed response', async () => {
  expect(parseTavilyResponse(undefined)).toEqual([]);
  expect(parseTavilyResponse({ results: 'nope' })).toEqual([]);
});

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

it('posts the query with a bearer key and returns parsed results', async () => {
  const fetchImpl = vi.fn(async () => jsonResponse(200, { results: [{ title: 'A', url: 'https://a.com', content: 'c' }] }));
  const out = await tavilySearch('latest next.js', 'tvly-key', fetchImpl);
  expect(out).toEqual({ results: [{ title: 'A', url: 'https://a.com', content: 'c' }] });
  const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe('https://api.tavily.com/search');
  expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tvly-key');
  expect(JSON.parse(init.body as string)).toMatchObject({ query: 'latest next.js', max_results: 5 });
});

it('reports the free-plan limit (HTTP 432 / 429) as an error, not a throw', async () => {
  for (const status of [429, 432]) {
    const out = await tavilySearch('q', 'k', async () => jsonResponse(status, {}));
    expect(out).toEqual({ results: [], error: SEARCH_LIMIT_MESSAGE });
  }
});

it('reports a bad key (HTTP 401) as an error', async () => {
  const out = await tavilySearch('q', 'k', async () => jsonResponse(401, {}));
  expect(out).toEqual({ results: [], error: SEARCH_KEY_MESSAGE });
});

it('reports a network failure as an error', async () => {
  const out = await tavilySearch('q', 'k', async () => {
    throw new Error('offline');
  });
  expect(out.results).toEqual([]);
  expect(out.error).toMatch(/search failed/i);
});
