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

/** Header = first row with at least 2 non-empty cells; rows above it (titles, blanks) are dropped. */
function toSheet(name: string, raw: Cell[][]): Sheet {
  const headerIdx = raw.findIndex((r) => r.filter((c) => !isBlank(c)).length >= 2);
  if (headerIdx < 0) return { name, columns: [], rows: raw.filter((r) => r.some((c) => !isBlank(c))) };
  const header = raw[headerIdx];
  const width = Math.max(header.length, ...raw.slice(headerIdx + 1).map((r) => r.length));
  const columns = Array.from({ length: width }, (_, i) =>
    isBlank(header[i] ?? null) ? `Column ${i + 1}` : String(header[i]).trim(),
  );
  const rows = raw
    .slice(headerIdx + 1)
    .filter((r) => r.some((c) => !isBlank(c)))
    .map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null));
  return { name, columns, rows };
}

function cellValue(cell: ExcelJS.Cell): Cell {
  const v = cell.value;
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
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
      return lines.join('\n');
    })
    .join('\n\n');
}
