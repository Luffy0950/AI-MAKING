import { it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow } from 'docx';
import { readXlsx, readCsv, readDocx, describeFile, truncate, decodeText } from './read';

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

it('reads CSV as one sheet', async () => {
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

it('describes a sheet with a 30-row preview and numeric totals', async () => {
  const rows = Array.from({ length: 40 }, (_, i) => [`item${i + 1}`, i + 1]);
  const text = describeFile({ name: 'big.xlsx', sheets: [{ name: 'S', columns: ['Item', 'Qty'], rows }] });
  expect(text).toContain('(40 rows total; showing first 30)');
  expect(text).toContain('| item30 | 30 |');
  expect(text).not.toContain('item31');
  expect(text).toContain('Qty total: 820');
});

it('truncates long text with a marker', async () => {
  const out = truncate('x'.repeat(70000));
  expect(out.endsWith('[Truncated: showed 60000 of 70000 characters]')).toBe(true);
  expect(truncate('short')).toBe('short');
});

it('skips a merged title row when finding the header', async () => {
  const wb = new ExcelJS.Workbook();
  const s = wb.addWorksheet('Inv');
  s.addRow(['MUNICIPAL WATERWORKS - INVENTORY']);
  s.mergeCells('A1:C1');
  s.addRow(['Item', 'Barangay', 'Qty']);
  s.addRow(['Meter', 'Dao', 3]);
  const [sheet] = await readXlsx(Buffer.from(await wb.xlsx.writeBuffer()));
  expect(sheet.columns).toEqual(['Item', 'Barangay', 'Qty']);
  expect(sheet.rows).toEqual([['Meter', 'Dao', 3]]);
});

it('skips short label rows above the real header', async () => {
  const [sheet] = readCsv('Office:,Waterworks\nPeriod:,November\nItem,Qty,Unit\nPipe,2,pc\n');
  expect(sheet.columns).toEqual(['Item', 'Qty', 'Unit']);
  expect(sheet.rows).toEqual([['Pipe', '2', 'pc']]);
});

it('leaves Total rows out so they are not counted twice', async () => {
  const [sheet] = readCsv('Item,Qty\nPipe,2\nValve,3\nTOTAL,5\nGrand Total:,5\n');
  expect(sheet.rows).toEqual([['Pipe', '2'], ['Valve', '3']]);
  expect(sheet.totalRows).toBe(2);
  const text = describeFile({ name: 'x.csv', sheets: [sheet] });
  expect(text).toContain('Qty total: 5');
  expect(text).toContain('2 total/subtotal rows from the file were left out');
});

it('reads Excel dates as YYYY-MM-DD', async () => {
  const wb = new ExcelJS.Workbook();
  const s = wb.addWorksheet('DTR');
  s.addRow(['Date', 'Hours']);
  s.addRow([new Date(Date.UTC(2026, 11, 15)), 8]);
  const [sheet] = await readXlsx(Buffer.from(await wb.xlsx.writeBuffer()));
  expect(sheet.rows).toEqual([['2026-12-15', 8]]);
});

it('decodes UTF-8 and Windows-1252 (Excel "CSV (Comma delimited)") text', async () => {
  expect(decodeText(Buffer.from('Peñaranda,Niño', 'utf8'))).toBe('Peñaranda,Niño');
  expect(decodeText(Buffer.from([0x50, 0x65, 0xf1, 0x61]))).toBe('Peña'); // ñ = 0xF1 in Windows-1252
  expect(decodeText(Buffer.from('\ufeffItem,Qty', 'utf8'))).toBe('Item,Qty'); // BOM removed
});
