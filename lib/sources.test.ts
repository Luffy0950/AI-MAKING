import { it, expect } from 'vitest';
import type { UIMessage } from 'ai';
import { getSources } from './sources';

const msg = (parts: UIMessage['parts']): UIMessage => ({ id: 'm1', role: 'assistant', parts });
const src = (url: string, title?: string) => ({ type: 'source-url' as const, sourceId: url, url, title });

it('returns numbered sources in order', async () => {
  const m = msg([{ type: 'text', text: 'hi' }, src('https://a.com', 'A'), src('https://b.com/x', 'B')]);
  expect(getSources(m)).toEqual([
    { n: 1, url: 'https://a.com', title: 'A' },
    { n: 2, url: 'https://b.com/x', title: 'B' },
  ]);
});

it('lists a duplicate URL once and keeps numbering continuous', async () => {
  const m = msg([src('https://a.com', 'A'), src('https://a.com', 'A again'), src('https://b.com', 'B')]);
  expect(getSources(m)).toEqual([
    { n: 1, url: 'https://a.com', title: 'A' },
    { n: 2, url: 'https://b.com', title: 'B' },
  ]);
});

it('returns [] when there are only text parts', async () => {
  expect(getSources(msg([{ type: 'text', text: 'no search' }]))).toEqual([]);
});

const searchPart = (urls: string[], state = 'output-available') =>
  ({
    type: 'tool-web_search',
    toolCallId: 't1',
    state,
    input: { query: 'q' },
    output: { results: urls.map((url) => ({ url, title: url.toUpperCase(), content: '' })) },
  }) as unknown as UIMessage['parts'][number];

it('reads sources from web_search tool results, deduped with source-url parts', async () => {
  const m = msg([src('https://a.com', 'A'), searchPart(['https://a.com', 'https://c.com'])]);
  expect(getSources(m)).toEqual([
    { n: 1, url: 'https://a.com', title: 'A' },
    { n: 2, url: 'https://c.com', title: 'HTTPS://C.COM' },
  ]);
});

it('ignores web_search parts that have no output yet', async () => {
  expect(getSources(msg([searchPart(['https://a.com'], 'input-available')]))).toEqual([]);
});

it('falls back to the hostname when title is missing', async () => {
  expect(getSources(msg([src('https://a.com/page')]))[0].title).toBe('a.com');
});

it("keeps the search's own numbers, website, label and checked date", () => {
  const part = {
    type: 'tool-web_search',
    toolCallId: 't9',
    state: 'output-available',
    input: { query: 'laravel routes' },
    output: {
      results: [
        { n: 1, url: 'https://laravel.com/docs/routing', title: 'Routing', content: '', site: 'laravel.com', kind: 'official', checked: '2026-12-22' },
        { n: 3, url: 'https://stackoverflow.com/q/1', title: 'SO', content: '', site: 'stackoverflow.com', kind: 'community', checked: '2026-12-22' },
      ],
    },
  } as unknown as UIMessage['parts'][number];
  expect(getSources(msg([part]))).toEqual([
    { n: 1, url: 'https://laravel.com/docs/routing', title: 'Routing', site: 'laravel.com', kind: 'official', checked: '2026-12-22' },
    { n: 3, url: 'https://stackoverflow.com/q/1', title: 'SO', site: 'stackoverflow.com', kind: 'community', checked: '2026-12-22' },
  ]);
});
