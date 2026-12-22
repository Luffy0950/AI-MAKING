import { expect, it } from 'vitest';
import { sourceKind, siteName, sourceRegistry } from './research';

it('labels official docs, community posts and everything else', async () => {
  expect(sourceKind('https://laravel.com/docs/11.x/routing')).toBe('official');
  expect(sourceKind('https://developer.mozilla.org/en-US/docs/Web')).toBe('official');
  expect(sourceKind('https://www.officialgazette.gov.ph/2024/law')).toBe('official');
  expect(sourceKind('https://docs.python.org/3/')).toBe('official');
  expect(sourceKind('https://stackoverflow.com/questions/1')).toBe('community');
  expect(sourceKind('https://www.reddit.com/r/laravel/x')).toBe('community');
  expect(sourceKind('https://medium.com/@someone/post')).toBe('community');
  expect(sourceKind('https://example.com/news')).toBe('other');
  expect(sourceKind('not a url')).toBe('other');
});

it('names the website without www', async () => {
  expect(siteName('https://www.php.net/manual/en/')).toBe('php.net');
});

it('numbers results across searches, official first, the same page keeping its number', async () => {
  const reg = sourceRegistry('2026-12-22');
  const first = reg.add([
    { title: 'SO answer', url: 'https://stackoverflow.com/q/1', content: 'a' },
    { title: 'Routing', url: 'https://laravel.com/docs/routing', content: 'b' },
  ]);
  expect(first.map((r) => [r.n, r.url])).toEqual([
    [1, 'https://laravel.com/docs/routing'],
    [2, 'https://stackoverflow.com/q/1'],
  ]);
  expect(first[0]).toMatchObject({ site: 'laravel.com', kind: 'official', checked: '2026-12-22' });
  const second = reg.add([
    { title: 'Routing', url: 'https://laravel.com/docs/routing', content: 'b' },
    { title: 'Blog', url: 'https://example.com/b', content: 'c' },
  ]);
  expect(second.map((r) => r.n)).toEqual([1, 3]);
});
