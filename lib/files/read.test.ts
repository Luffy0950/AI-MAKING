import { it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow } from 'docx';
import { readXlsx, readCsv, readDocx, describeFile, truncate } from './read';

async function workbook(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const s1 = wb.addWorksheet('Nov');
  s1.addRow(['Inventory Nov']); // title row (1 cell)
  s1.addRow([]); // blank row
  s1.addRow(['Item', 'Qty']); // real header
  s1.addRow(['Meter', 3]);
  s1.addRow(['Pipe', 2]);
  const s2 = wb.addWorksheet('Dec');
  s2.addRow(['Item', 'Qty']);
  s2.addRow(['Valve', 7]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

it('reads every sheet and finds the header below a title row', async () => {
  const sheets = await readXlsx(await workbook());
  expect(sheets.map((s) => s.name)).toEqual(['Nov', 'Dec']);
  expect(sheets[0].columns).toEqual(['Item', 'Qty']);
  expect(sheets[0].rows).toEqual([
    ['Meter', 3],
    ['Pipe', 2],
  ]);
});

it('names blank headers', async () => {
  const wb = new ExcelJS.Workbook();
  const s = wb.addWorksheet('S');
  s.addRow(['Item', null, 'Qty']);
  s.addRow(['a', 'b', 1]);
  const [sheet] = await readXlsx(Buffer.from(await wb.xlsx.writeBuffer()));
  expect(sheet.columns).toEqual(['Item', 'Column 2', 'Qty']);
});

it('reads CSV as one sheet', () => {
  expect(readCsv('a,b\n1,2\n\n')).toEqual([{ name: 'Sheet1', columns: ['a', 'b'], rows: [['1', '2']] }]);
});

it('reads a docx as markdown with headings and table text', async () => {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ text: 'Activities', heading: HeadingLevel.HEADING_1 }),
          new Paragraph('Fixed a leak at Dao.'),
          new Table({
            rows: [
              new TableRow({ children: [new TableCell({ children: [new Paragraph('Date')] }), new TableCell({ children: [new Paragraph('Hours')] })] }),
              new TableRow({ children: [new TableCell({ children: [new Paragraph('Mon')] }), new TableCell({ children: [new Paragraph('8')] })] }),
            ],
          }),
        ],
      },
    ],
  });
  const md = await readDocx(await Packer.toBuffer(doc));
  expect(md).toContain('# Activities');
  expect(md).toContain('Fixed a leak at Dao.');
  expect(md).toContain('Hours');
  expect(md).toContain('Mon');
});

it('describes a sheet with a 30-row preview and numeric totals', () => {
  const rows = Array.from({ length: 40 }, (_, i) => [`item${i + 1}`, i + 1]);
  const text = describeFile({ name: 'big.xlsx', sheets: [{ name: 'S', columns: ['Item', 'Qty'], rows }] });
  expect(text).toContain('(40 rows total; showing first 30)');
  expect(text).toContain('| item30 | 30 |');
  expect(text).not.toContain('item31');
  expect(text).toContain('Qty total: 820');
});

it('truncates long text with a marker', () => {
  const out = truncate('x'.repeat(70000));
  expect(out.endsWith('[Truncated: showed 60000 of 70000 characters]')).toBe(true);
  expect(truncate('short')).toBe('short');
});
