import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ITableCellBorders,
} from 'docx';
import type { Block, ReportOutline } from '@/lib/report/outline';
import { BLANK, COLOR, FONT, PAGE, normalizeRows } from './style';

const TWIP = 1440; // twips per inch
const FONT_NAME = 'Calibri';
const pt = (n: number) => n * 2; // docx sizes are half-points

const line = (border = COLOR.border) => ({ style: BorderStyle.SINGLE, size: 4, color: border });
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const gridBorders: ITableCellBorders = { top: line(), bottom: line(), left: line(), right: line() };
const noBorders: ITableCellBorders = { top: none, bottom: none, left: none, right: none };

const p = (text: string, opts: { bold?: boolean; size?: number; color?: string; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; after?: number } = {}) =>
  new Paragraph({
    alignment: opts.align,
    spacing: { after: opts.after ?? 120 },
    children: [new TextRun({ text, bold: opts.bold, size: pt(opts.size ?? FONT.body), color: opts.color ?? COLOR.text, font: FONT_NAME })],
  });

function table(columns: string[], rows: string[][]): Table {
  const cell = (text: string, header: boolean) =>
    new TableCell({
      borders: gridBorders,
      shading: header ? { type: ShadingType.CLEAR, fill: COLOR.headerFill, color: 'auto' } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [p(text, { bold: header, after: 0 })],
    });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: columns.map((c) => cell(c, true)) }),
      ...normalizeRows(columns, rows).map((r) => new TableRow({ children: r.map((c) => cell(c, false)) })),
    ],
  });
}

function block(b: Block): (Paragraph | Table)[] {
  switch (b.type) {
    case 'paragraph':
      return [p(b.text)];
    case 'bullets':
      return b.items.map((t) => new Paragraph({ bullet: { level: 0 }, spacing: { after: 60 }, children: [new TextRun({ text: t, size: pt(FONT.body), font: FONT_NAME })] }));
    case 'numbered':
      return b.items.map(
        (t) => new Paragraph({ numbering: { reference: 'numbered', level: 0 }, spacing: { after: 60 }, children: [new TextRun({ text: t, size: pt(FONT.body), font: FONT_NAME })] }),
      );
    case 'table':
      return [table(b.columns, b.rows), p('', { after: 120 })];
  }
}

function signatures(sigs: NonNullable<ReportOutline['signatures']>): Table {
  const cell = (s: (typeof sigs)[number]) =>
    new TableCell({
      borders: noBorders,
      width: { size: 50, type: WidthType.PERCENTAGE },
      children: [
        p(`${s.label}:`, { after: 360 }),
        p(s.name || BLANK, { bold: Boolean(s.name), after: 0 }),
        p(s.position || BLANK, { color: COLOR.muted, after: 240 }),
      ],
    });
  const rows: TableRow[] = [];
  for (let i = 0; i < sigs.length; i += 2) {
    const pair = sigs.slice(i, i + 2);
    const cells = pair.map(cell);
    if (cells.length === 1) cells.push(new TableCell({ borders: noBorders, children: [p('')] }));
    rows.push(new TableRow({ children: cells }));
  }
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { ...noBorders, insideHorizontal: none, insideVertical: none }, rows });
}

export async function renderDocx(o: ReportOutline): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];
  for (const h of o.headerLines ?? []) children.push(p(h, { bold: true, align: AlignmentType.CENTER, after: 40 }));
  if (o.headerLines?.length) children.push(p('', { after: 120 }));
  children.push(
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: o.subtitle ? 60 : 240 },
      children: [new TextRun({ text: o.title, bold: true, size: pt(FONT.title), color: COLOR.accent, font: FONT_NAME })],
    }),
  );
  if (o.subtitle) children.push(p(o.subtitle, { align: AlignmentType.CENTER, color: COLOR.muted, after: 240 }));
  for (const m of o.meta ?? []) {
    children.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new TextRun({ text: `${m.label}: `, bold: true, size: pt(FONT.body), font: FONT_NAME }),
          new TextRun({ text: m.value, size: pt(FONT.body), font: FONT_NAME }),
        ],
      }),
    );
  }
  if (o.meta?.length) children.push(p('', { after: 120 }));

  for (const s of o.sections) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 120 },
        children: [new TextRun({ text: s.heading, bold: true, size: pt(FONT.heading), color: COLOR.accent, font: FONT_NAME })],
      }),
    );
    for (const b of s.blocks) children.push(...block(b));
  }

  if (o.signatures?.length) {
    children.push(p('', { after: 360 }));
    children.push(signatures(o.signatures));
  }

  const doc = new Document({
    numbering: {
      config: [{ reference: 'numbered', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START }] }],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE.widthIn * TWIP, height: PAGE.heightIn * TWIP },
            margin: { top: PAGE.marginIn * TWIP, bottom: PAGE.marginIn * TWIP, left: PAGE.marginIn * TWIP, right: PAGE.marginIn * TWIP },
          },
        },
        children,
      },
    ],
  });
  return Packer.toBuffer(doc);
}
