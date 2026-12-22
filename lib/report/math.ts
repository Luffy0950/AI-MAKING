export type Cell = string | number | null;
/** totalRows: Total/Subtotal rows found in the file and left out of `rows`, so sums aren't doubled. */
export type Sheet = { name: string; columns: string[]; rows: Cell[][]; totalRows?: number };
export type ParsedFile = { name: string; sheets: Sheet[] };

export type CalcOp = 'sum' | 'average' | 'min' | 'max' | 'count';
export type TableOp = CalcOp | 'count_distinct';

export type AnalyzeArgs = {
  file: string;
  sheet?: string;
  operation: TableOp;
  column?: string;
  groupBy?: string;
  filter?: { column: string; equals: string };
};

export type AnalyzeResult =
  | { result: number; skipped: number }
  | { groups: { key: string; value: number }[]; skipped: number }
  | { error: string };

const round2 = (n: number) => Math.round(n * 100) / 100;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A number from a cell, accepting text like "1,250" or "₱ 300.50". Null when it isn't a number. */
export function toNumber(c: Cell): number | null {
  if (typeof c === 'number') return Number.isFinite(c) ? c : null;
  if (typeof c !== 'string') return null;
  const cleaned = c.replace(/[₱$€£,\s]/g, '').replace(/^php/i, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

function compute(op: CalcOp, values: number[]): number {
  if (op === 'count') return values.length;
  if (values.length === 0) return 0;
  if (op === 'sum') return values.reduce((a, b) => a + b, 0);
  if (op === 'average') return values.reduce((a, b) => a + b, 0) / values.length;
  if (op === 'min') return Math.min(...values);
  return Math.max(...values);
}

/** Arithmetic over numbers the model read from notes or documents. */
export function calculate(op: CalcOp, values: number[]): { result: number } {
  return { result: round2(compute(op, values)) };
}

const cellText = (c: Cell) => (c === null ? '' : String(c));

/** Totals, counts and averages computed by code over a parsed spreadsheet. */
export function analyzeTable(files: ParsedFile[], args: AnalyzeArgs): AnalyzeResult {
  const file = files.find((f) => same(f.name, args.file));
  if (!file) return { error: `Unknown file "${args.file}". Files: ${files.map((f) => f.name).join(', ') || '(none)'}` };

  const sheet = args.sheet ? file.sheets.find((s) => same(s.name, args.sheet!)) : file.sheets[0];
  if (!sheet) return { error: `Unknown sheet "${args.sheet}". Sheets: ${file.sheets.map((s) => s.name).join(', ')}` };

  const col = (name: string) => sheet.columns.findIndex((c) => same(c, name));
  const unknown = (name: string) => ({ error: `Unknown column "${name}". Columns: ${sheet.columns.join(', ')}` });

  const valueIdx = args.column !== undefined ? col(args.column) : -1;
  if (args.column !== undefined && valueIdx < 0) return unknown(args.column);
  if (args.operation !== 'count' && valueIdx < 0) return { error: `Operation "${args.operation}" needs a column` };
  const groupIdx = args.groupBy !== undefined ? col(args.groupBy) : -1;
  if (args.groupBy !== undefined && groupIdx < 0) return unknown(args.groupBy);
  const filterIdx = args.filter ? col(args.filter.column) : -1;
  if (args.filter && filterIdx < 0) return unknown(args.filter.column);

  const rows = sheet.rows.filter((r) => !args.filter || same(cellText(r[filterIdx] ?? null), args.filter.equals));

  let skipped = 0;
  const reduce = (subset: Cell[][]): number => {
    if (args.operation === 'count') return subset.length;
    if (args.operation === 'count_distinct') {
      return new Set(subset.map((r) => cellText(r[valueIdx] ?? null).trim()).filter(Boolean)).size;
    }
    const nums: number[] = [];
    for (const r of subset) {
      const n = toNumber(r[valueIdx] ?? null);
      if (n === null) skipped += 1;
      else nums.push(n);
    }
    return round2(compute(args.operation, nums));
  };

  if (groupIdx < 0) {
    const result = reduce(rows);
    return { result, skipped };
  }

  const groups = new Map<string, Cell[][]>();
  for (const r of rows) {
    const key = cellText(r[groupIdx] ?? null).trim() || '(blank)';
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const out = [...groups].map(([key, subset]) => ({ key, value: reduce(subset) }));
  return { groups: out, skipped };
}
