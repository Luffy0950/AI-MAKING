import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import Papa from 'papaparse';
import { toNumber, type Cell, type ParsedFile, type Sheet } from '@/lib/report/math';

export const MAX_TEXT = 60000;
export const PREVIEW_ROWS = 30;

/** Cuts long extracted text and says so, so nothing is silently dropped. */
export function truncate(text: string, max = MAX_TEXT): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n[Truncated: showed ${max} of ${text.length} characters]`;
}

const isBlank = (c: Cell) => c === null || (typeof c === 'string' && c.trim() === '');

const nonBlank = (r: Cell[]) => r.filter((c) => !isBlank(c));
/** Index just past the last non-empty cell. */
const span = (r: Cell[]) => {
  for (let i = r.length - 1; i >= 0; i--) if (!isBlank(r[i])) return i + 1;
  return 0;
};
const distinct = (r: Cell[]) => new Set(nonBlank(r).map((c) => String(c).trim())).size;
const TOTAL_ROW = /^(grand\s*)?(sub)?\s*total\b/i;
const HEADER_SEARCH = 20;

/**
 * Header = the first row with at least 2 different values (a merged title repeats one value) that reaches
 * as far right as the next 3 rows (short "Office: | Waterworks" label rows don't). Rows above it are dropped.
 * Rows starting with "Total"/"Subtotal" are left out and counted, so totals aren't doubled.
 */
function toSheet(name: string, raw: Cell[][]): Sheet {
  const filled = raw.map((r, i) => ({ r, i })).filter(({ r }) => nonBlank(r).length > 0);
  const candidates = filled.slice(0, HEADER_SEARCH).filter(({ r }) => distinct(r) >= 2);
  const pick =
    candidates.find(({ r, i }) => {
      const next = filled.filter((f) => f.i > i).slice(0, 3);
      return next.every((f) => span(r) >= span(f.r));
    }) ?? candidates[0];
  if (!pick) return { name, columns: [], rows: filled.map(({ r }) => r) };

  const header = pick.r;
  const body = raw.slice(pick.i + 1).filter((r) => nonBlank(r).length > 0);
  let width = header.length;
  for (const r of body) width = Math.max(width, r.length);
  const columns = Array.from({ length: width }, (_, i) =>
    isBlank(header[i] ?? null) ? `Column ${i + 1}` : String(header[i]).trim(),
  );
  const isTotal = (r: Cell[]) => {
    const first = nonBlank(r)[0];
    return typeof first === 'string' && TOTAL_ROW.test(first.trim());
  };
  const totalRows = body.filter(isTotal).length;
  const rows = body.filter((r) => !isTotal(r)).map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null));
  return totalRows ? { name, columns, rows, totalRows } : { name, columns, rows };
}

function cellValue(cell: ExcelJS.Cell): Cell {
  const v = cell.value;
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  // ExcelJS dates are UTC-based; cell.text would give a long, timezone-shifted string.
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object' && 'result' in v && typeof v.result === 'number') return v.result; // formula
  const text = cell.text?.trim() ?? '';
  return text === '' ? null : text;
}

export async function readXlsx(buf: Buffer): Promise<Sheet[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  return wb.worksheets.map((ws) => {
    const raw: Cell[][] = [];
    for (let r = 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const cells: Cell[] = [];
      for (let c = 1; c <= Math.max(row.cellCount, ws.columnCount); c++) cells.push(cellValue(row.getCell(c)));
      while (cells.length && isBlank(cells[cells.length - 1])) cells.pop();
      raw.push(cells);
    }
    return toSheet(ws.name, raw);
  });
}

/** Text from a file: UTF-8 when valid, else Windows-1252 (what Excel's "CSV (Comma delimited)" saves). */
export function decodeText(buf: Buffer): string {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    text = new TextDecoder('windows-1252').decode(buf);
  }
  return text.replace(/^\ufeff/, '');
}

export function readCsv(text: string): Sheet[] {
  const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
  return [toSheet('Sheet1', parsed.data as Cell[][])];
}

type MammothWithMarkdown = typeof mammoth & {
  convertToMarkdown(input: { buffer: Buffer }): Promise<{ value: string }>;
};

export async function readDocx(buf: Buffer): Promise<string> {
  const { value } = await (mammoth as MammothWithMarkdown).convertToMarkdown({ buffer: buf });
  // mammoth escapes punctuation ("Dao\."); the model reads plain text better.
  return value
    .replace(/\\([\\`*_{}\[\]()#+\-.!|>])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const mdCell = (c: Cell) => (c === null ? '' : String(c).replace(/\|/g, '\\|').replace(/\n/g, ' '));

/** What the model sees for a spreadsheet: columns, row count, a 30-row preview and numeric totals. */
export function describeFile(file: ParsedFile): string {
  return file.sheets
    .map((s) => {
      const lines = [`Sheet "${s.name}" — columns: ${s.columns.join(', ') || '(none)'}`];
      const shown = s.rows.slice(0, PREVIEW_ROWS);
      lines.push(
        s.rows.length > PREVIEW_ROWS
          ? `(${s.rows.length} rows total; showing first ${PREVIEW_ROWS})`
          : `(${s.rows.length} rows)`,
      );
      if (s.columns.length) {
        lines.push(`| ${s.columns.map((c) => mdCell(c)).join(' | ')} |`);
        lines.push(`| ${s.columns.map(() => '---').join(' | ')} |`);
        for (const r of shown) lines.push(`| ${r.map(mdCell).join(' | ')} |`);
      }
      const totals = s.columns.flatMap((name, i) => {
        const nums = s.rows.map((r) => toNumber(r[i] ?? null)).filter((n): n is number => n !== null);
        if (nums.length === 0 || nums.length < s.rows.length / 2) return [];
        return [`${name} total: ${Math.round(nums.reduce((a, b) => a + b, 0) * 100) / 100}`];
      });
      if (totals.length) lines.push(totals.join('; '));
      if (s.totalRows) {
        lines.push(`(${s.totalRows} total/subtotal row${s.totalRows > 1 ? 's' : ''} from the file were left out of the rows and totals above.)`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}
