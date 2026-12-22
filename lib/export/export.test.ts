// @vitest-environment node
import { it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import type { ReportOutline } from '@/lib/report/outline';
import { renderDocx } from './docx';
import { renderPdf } from './pdf';
import { renderXlsx } from './xlsx';
import { BLANK, normalizeRows, sheetNames, PAGE } from './style';

const outline: ReportOutline = {
  headerLines: ['BOHOL WATER UTILITIES INC.'],
  title: 'Weekly Accomplishment Report',
  subtitle: 'Week 12 · December 15–19, 2026',
  meta: [{ label: 'Name', value: 'Juan Dela Cruz' }],
  sections: [
    { heading: 'Summary', blocks: [{ type: 'paragraph', text: 'A productive week.' }] },
    { heading: 'Activities', blocks: [{ type: 'bullets', items: ['Fixed pipe leak at Dao', 'Replaced meter in Cortes'] }] },
    {
      heading: 'Hours / Log?',
      blocks: [
        {
          type: 'table',
          columns: ['Day', 'Task', 'Hours'],
          rows: [
            ['Mon', 'Leak repair', '8'],
            ['Tue', 'Meeting'],
          ],
        },
      ],
    },
  ],
  signatures: [
    { label: 'Prepared by', name: 'Juan Dela Cruz', position: 'OJT Trainee' },
    { label: 'Noted by' },
  ],
};

it('uses Letter paper with 1-inch margins', async () => {
  expect(PAGE).toEqual({ widthIn: 8.5, heightIn: 11, marginIn: 1 });
  expect(BLANK).toBe('________________');
});

it('pads short rows and cuts long ones', async () => {
  expect(normalizeRows(['a', 'b', 'c'], [['1'], ['1', '2', '3', '4']])).toEqual([
    ['1', '', ''],
    ['1', '2', '3'],
  ]);
});

it('makes safe, unique Excel sheet names', async () => {
  const names = sheetNames(['Costs / Repairs?', 'Costs / Repairs?', 'x'.repeat(40)]);
  expect(names[0]).toBe('Costs - Repairs');
  expect(names[1]).toBe('Costs - Repairs (2)');
  expect(names[2]).toHaveLength(31);
  expect(sheetNames(['Report'])).toEqual(['Report (2)']); // "Report" is taken by the first sheet
});

it('renders a Word document with every part', async () => {
  const { value } = await mammoth.extractRawText({ buffer: await renderDocx(outline) });
  for (const s of [
    'BOHOL WATER UTILITIES INC.',
    'Weekly Accomplishment Report',
    'Week 12',
    'Name: Juan Dela Cruz',
    'Summary',
    'Fixed pipe leak at Dao',
    'Hours / Log?',
    'Leak repair',
    'Meeting',
    'Prepared by',
    'OJT Trainee',
    'Noted by',
    BLANK,
  ]) {
    expect(value).toContain(s);
  }
});

it('renders a PDF', async () => {
  const buf = await renderPdf(outline);
  expect(buf.subarray(0, 4).toString()).toBe('%PDF');
  expect(buf.length).toBeGreaterThan(1000);
});

it('renders an Excel workbook: Report sheet first, then one sheet per table', async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await renderXlsx(outline)) as unknown as ArrayBuffer);
  expect(wb.worksheets.map((w) => w.name)).toEqual(['Report', 'Hours - Log']);
  const t = wb.getWorksheet('Hours - Log')!;
  expect(t.getRow(1).getCell(1).value).toBe('Day');
  expect(t.getRow(1).font?.bold).toBe(true);
  expect(t.rowCount).toBe(3);
  expect(t.getRow(3).getCell(3).value ?? '').toBe('');
  const report = wb.getWorksheet('Report')!;
  expect(report.getRow(1).getCell(1).value).toBe('BOHOL WATER UTILITIES INC.');
});

it('renders a report with no tables as a single sheet', async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(
    (await renderXlsx({ title: 'T', sections: [{ heading: 'A', blocks: [{ type: 'paragraph', text: 'x' }] }] })) as unknown as ArrayBuffer,
  );
  expect(wb.worksheets.map((w) => w.name)).toEqual(['Report']);
});

it('keeps codes with leading zeros as text but writes plain numbers as numbers', async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(
    (await renderXlsx({
      title: 'T',
      sections: [{ heading: 'Meters', blocks: [{ type: 'table', columns: ['Account', 'Amount'], rows: [['00123', '1,250.50'], ['0', '0.5']] }] }],
    })) as unknown as ArrayBuffer,
  );
  const ws = wb.getWorksheet('Meters')!;
  expect(ws.getRow(2).getCell(1).value).toBe('00123');
  expect(ws.getRow(2).getCell(2).value).toBe(1250.5);
  expect(ws.getRow(3).getCell(1).value).toBe(0);
  expect(ws.getRow(3).getCell(2).value).toBe(0.5);
});

it('makes sheet names Excel accepts: no "History", no edge apostrophes', async () => {
  expect(sheetNames(['History', "'Q4' Sales"])).toEqual(['History (2)', 'Q4\' Sales']);
  const table = { type: 'table' as const, columns: ['a'], rows: [['1']] };
  await expect(
    renderXlsx({ title: 'T', sections: [{ heading: 'History', blocks: [table] }, { heading: "'Q4' Sales", blocks: [table] }] }),
  ).resolves.toBeInstanceOf(Buffer);
});
