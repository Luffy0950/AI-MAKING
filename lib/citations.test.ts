import { expect, it } from 'vitest';
import { checkCitations } from './citations';

const sources = [
  { n: 1, url: 'https://laravel.com/docs/routing', title: 'Routing' },
  { n: 2, url: 'https://stackoverflow.com/q/1', title: 'SO' },
];

it('turns [n] into a link to the real page and remembers which were cited', async () => {
  const out = checkCitations('According to the Laravel documentation [1], routes live in web.php [1][2].', sources);
  expect(out.body).toBe(
    'According to the Laravel documentation [[1]](https://laravel.com/docs/routing), routes live in web.php [[1]](https://laravel.com/docs/routing)[[2]](https://stackoverflow.com/q/1).',
  );
  expect([...out.cited]).toEqual([1, 2]);
});

it('drops citation numbers and links that did not come from the search', async () => {
  const out = checkCitations('See [7] and [the docs](https://made-up.example/page) or https://fake.example/x.', sources);
  expect(out.body).toBe('See  and the docs or (link removed: not from the search).');
  expect(out.removed).toBe(3);
});

it('keeps links that match a real source and leaves code blocks alone', async () => {
  const out = checkCitations('Read [Routing](https://laravel.com/docs/routing).\n```php\n$url = "https://api.example/x"; $a[1];\n```', sources);
  expect(out.body).toBe('Read [Routing](https://laravel.com/docs/routing).\n```php\n$url = "https://api.example/x"; $a[1];\n```');
  expect(out.removed).toBe(0);
});

it('does nothing to an answer without sources except removing invented links', async () => {
  const out = checkCitations('Plain answer with list item [1] text.', []);
  expect(out.body).toBe('Plain answer with list item  text.');
});

it('splits a combined citation like [1, 2] into one link per source', async () => {
  const out = checkCitations('Use the Route facade [1, 2].', sources);
  expect(out.body).toBe('Use the Route facade [[1]](https://laravel.com/docs/routing)[[2]](https://stackoverflow.com/q/1).');
  expect(checkCitations('Mixed [1, 9].', sources).body).toBe('Mixed [[1]](https://laravel.com/docs/routing).');
});
