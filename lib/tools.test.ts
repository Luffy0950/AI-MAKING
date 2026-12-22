import { it, expect, vi } from 'vitest';
import { buildTools } from './tools';
import type { ParsedFile } from './report/math';

const files: ParsedFile[] = [
  {
    name: 'inventory.xlsx',
    sheets: [
      {
        name: 'Nov',
        columns: ['Item', 'Barangay', 'Qty'],
        rows: [
          ['Meter', 'Dao', 3],
          ['Pipe', 'Dao', '2'],
          ['Meter', 'Cortes', 5],
          ['Valve', 'Cortes', 'n/a'],
        ],
      },
    ],
  },
];

const opts = { toolCallId: 't1', messages: [] } as const;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const run = (tool: any, input: unknown) => tool.execute(input, opts);

it('has the report, table and calculate tools, and web_search only with a Tavily key', async () => {
  const t = buildTools({ files: [], googleSearch: false });
  expect(Object.keys(t).sort()).toEqual(['analyze_table', 'calculate', 'create_app', 'create_report']);
  expect(Object.keys(buildTools({ files: [], tavilyKey: 'k', googleSearch: false }))).toContain('web_search');
  expect(Object.keys(buildTools({ files: [], googleSearch: true }))).toContain('google_search');
});

it('create_report reports problems for a bad table', async () => {
  const t = buildTools({ files: [], googleSearch: false });
  const out = await run(t.create_report, {
    title: 'R',
    sections: [{ heading: 'Costs', blocks: [{ type: 'table', columns: ['a', 'b', 'c'], rows: [['1', '2', '3'], ['1', '2']] }] }],
  });
  expect(out).toEqual({ ok: false, problems: ['Section "Costs": table row 2 has 2 cells, expected 3'] });
  expect(await run(t.create_report, { title: 'R', sections: [{ heading: 'A', blocks: [{ type: 'paragraph', text: 'x' }] }] })).toEqual({ ok: true });
});

it('analyze_table sums an attached sheet', async () => {
  const t = buildTools({ files, googleSearch: false });
  expect(await run(t.analyze_table, { file: 'inventory.xlsx', operation: 'sum', column: 'Qty' })).toEqual({ result: 10, skipped: 1 });
});

it('calculate adds plain values', async () => {
  const t = buildTools({ files: [], googleSearch: false });
  expect(await run(t.calculate, { operation: 'sum', values: [8, 6] })).toEqual({ result: 14 });
});

it('create_app accepts a valid app and reports problems for empty code', async () => {
  const t = buildTools({ files: [], googleSearch: false });
  const app = { title: 'Calc', language: 'python', filename: 'calc.py', code: 'print(1)', summary: 's' };
  expect(await run(t.create_app, app)).toEqual({ ok: true });
  const out = await run(t.create_app, { ...app, code: '' });
  expect(out.ok).toBe(false);
  expect(out.problems.length).toBeGreaterThan(0);
});

it('web_search numbers results across searches in one answer, official pages first', async () => {
  const fetchImpl = vi.fn(async () =>
    new Response(
      JSON.stringify({
        results: [
          { title: 'SO', url: 'https://stackoverflow.com/q/1', content: 'a' },
          { title: 'Docs', url: 'https://laravel.com/docs/routing', content: 'b' },
        ],
      }),
      { status: 200 },
    ),
  );
  const t = buildTools({ files: [], tavilyKey: 'k', googleSearch: false, fetchImpl, today: '2026-12-22' });
  const out = await run(t.web_search, { query: 'laravel routes' });
  expect(out.results.map((r: { n: number; kind: string }) => [r.n, r.kind])).toEqual([[1, 'official'], [2, 'community']]);
  expect(out.results[0].checked).toBe('2026-12-22');
  const again = await run(t.web_search, { query: 'laravel routes again' });
  expect(again.results.map((r: { n: number }) => r.n)).toEqual([1, 2]);
});
