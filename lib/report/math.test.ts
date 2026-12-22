import { it, expect } from 'vitest';
import { calculate, toNumber, analyzeTable, type ParsedFile } from './math';

it('calculates over plain values', async () => {
  expect(calculate('sum', [8, 6, 7.5])).toEqual({ result: 21.5 });
  expect(calculate('average', [])).toEqual({ result: 0 });
  expect(calculate('count', [1, 2, 3])).toEqual({ result: 3 });
  expect(calculate('max', [3, 9, 1])).toEqual({ result: 9 });
});

it('reads numbers stored as text', async () => {
  expect(toNumber('1,250')).toBe(1250);
  expect(toNumber('₱ 300.50')).toBe(300.5);
  expect(toNumber(' 12 ')).toBe(12);
  expect(toNumber(7)).toBe(7);
  expect(toNumber('n/a')).toBeNull();
  expect(toNumber(null)).toBeNull();
  expect(toNumber('')).toBeNull();
});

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
      { name: 'Dec', columns: ['Item', 'Qty'], rows: [['Meter', 100]] },
    ],
  },
];

it('sums a column, skipping non-numeric cells', async () => {
  expect(analyzeTable(files, { file: 'inventory.xlsx', operation: 'sum', column: 'Qty' })).toEqual({ result: 10, skipped: 1 });
});

it('groups by a column', async () => {
  expect(analyzeTable(files, { file: 'inventory.xlsx', operation: 'sum', column: 'Qty', groupBy: 'Barangay' })).toEqual({
    groups: [
      { key: 'Dao', value: 5 },
      { key: 'Cortes', value: 5 },
    ],
    skipped: 1,
  });
});

it('counts with a filter and counts distinct values', async () => {
  expect(
    analyzeTable(files, { file: 'inventory.xlsx', operation: 'count', filter: { column: 'Item', equals: 'Meter' } }),
  ).toEqual({ result: 2, skipped: 0 });
  expect(analyzeTable(files, { file: 'inventory.xlsx', operation: 'count_distinct', column: 'Item' })).toEqual({
    result: 3,
    skipped: 0,
  });
});

it('matches names ignoring case and picks a named sheet', async () => {
  expect(analyzeTable(files, { file: 'INVENTORY.XLSX', sheet: 'dec', operation: 'sum', column: 'qty' })).toEqual({
    result: 100,
    skipped: 0,
  });
});

it('reports unknown file, sheet or column', async () => {
  expect(analyzeTable(files, { file: 'inventory.xlsx', operation: 'sum', column: 'Qtty' })).toEqual({
    error: 'Unknown column "Qtty". Columns: Item, Barangay, Qty',
  });
  expect(analyzeTable(files, { file: 'nope.csv', operation: 'count' })).toEqual({
    error: 'Unknown file "nope.csv". Files: inventory.xlsx',
  });
  expect(analyzeTable(files, { file: 'inventory.xlsx', sheet: 'Jan', operation: 'count' })).toEqual({
    error: 'Unknown sheet "Jan". Sheets: Nov, Dec',
  });
});

it('rounds results to 2 decimals', async () => {
  expect(calculate('average', [1, 1, 2])).toEqual({ result: 1.33 });
});
