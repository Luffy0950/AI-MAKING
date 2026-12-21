import ExcelJS from 'exceljs';
import type { ReportOutline } from '@/lib/report/outline';
import { BLANK, COLOR, normalizeRows, sheetNames } from './style';

/** Sets each column's width to fit its longest value (bounded). */
function autoWidth(ws: ExcelJS.Worksheet) {
  ws.columns.forEach((col) => {
    let max = 8;
    col.eachCell?.({ includeEmpty: false }, (c) => {
      max = Math.max(max, String(c.value ?? '').length + 2);
    });
    col.width = Math.min(max, 60);
  });
}

/** Plain numbers ("1,250.50", "-3") become numbers so Excel can sum them; codes like "00123" stay text. */
function cellValue(v: string): string | number {
  const n = v.replace(/,/g, '');
  return /^-?(0|[1-9]\d*)(\.\d+)?$/.test(n) ? Number(n) : v;
}

export async function renderXlsx(o: ReportOutline): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.title = o.title;

  // Sheet 1: the report's text, one paragraph per row.
  const report = wb.addWorksheet('Report');
  report.getColumn(1).width = 100;
  const add = (text: string, opts: { bold?: boolean; size?: number; color?: string } = {}) => {
    const row = report.addRow([text]);
    row.font = { bold: opts.bold, size: opts.size, color: opts.color ? { argb: `FF${opts.color}` } : undefined };
    row.alignment = { wrapText: true, vertical: 'top' };
  };
  for (const h of o.headerLines ?? []) add(h, { bold: true });
  add(o.title, { bold: true, size: 16, color: COLOR.accent });
  if (o.subtitle) add(o.subtitle, { color: COLOR.muted });
  for (const m of o.meta ?? []) add(`${m.label}: ${m.value}`);
  for (const s of o.sections) {
    report.addRow([]);
    add(s.heading, { bold: true, size: 13, color: COLOR.accent });
    for (const b of s.blocks) {
      if (b.type === 'paragraph') add(b.text);
      else if (b.type === 'bullets') b.items.forEach((t) => add(`• ${t}`));
      else if (b.type === 'numbered') b.items.forEach((t, i) => add(`${i + 1}. ${t}`));
      else add(`(Table: see sheet for "${s.heading}")`, { color: COLOR.muted });
    }
  }
  if (o.signatures?.length) {
    report.addRow([]);
    for (const sig of o.signatures) add(`${sig.label}: ${sig.name || BLANK} — ${sig.position || BLANK}`);
  }

  // One sheet per table, named after its section.
  const tables = o.sections.flatMap((s) =>
    s.blocks.flatMap((b) => (b.type === 'table' ? [{ heading: s.heading, columns: b.columns, rows: b.rows }] : [])),
  );
  const names = sheetNames(tables.map((t) => t.heading));
  tables.forEach((t, i) => {
    const ws = wb.addWorksheet(names[i]);
    const header = ws.addRow(t.columns);
    header.font = { bold: true };
    header.eachCell((c) => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${COLOR.headerFill}` } };
    });
    for (const r of normalizeRows(t.columns, t.rows)) {
      ws.addRow(r.map(cellValue));
    }
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    autoWidth(ws);
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}
