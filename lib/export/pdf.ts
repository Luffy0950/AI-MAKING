import pdfmake from 'pdfmake';
import Roboto from 'pdfmake/fonts/Roboto';
import type { Block, ReportOutline } from '@/lib/report/outline';
import { BLANK, COLOR, FONT, PAGE, normalizeRows } from './style';

const PT = 72; // points per inch
let fontsReady = false;

type Node = Record<string, unknown> | string;

function block(b: Block): Node[] {
  switch (b.type) {
    case 'paragraph':
      return [{ text: b.text, margin: [0, 0, 0, 6] }];
    case 'bullets':
      return [{ ul: b.items, margin: [0, 0, 0, 6] }];
    case 'numbered':
      return [{ ol: b.items, margin: [0, 0, 0, 6] }];
    case 'table':
      return [
        {
          table: {
            headerRows: 1,
            widths: b.columns.map(() => '*'),
            body: [
              b.columns.map((c) => ({ text: c, bold: true, fillColor: `#${COLOR.headerFill}` })),
              ...normalizeRows(b.columns, b.rows),
            ],
          },
          layout: {
            hLineColor: () => `#${COLOR.border}`,
            vLineColor: () => `#${COLOR.border}`,
            paddingTop: () => 3,
            paddingBottom: () => 3,
          },
          margin: [0, 2, 0, 10],
        },
      ];
  }
}

function signatures(sigs: NonNullable<ReportOutline['signatures']>): Node {
  const one = (s: (typeof sigs)[number]): Node => ({
    stack: [
      { text: `${s.label}:`, margin: [0, 0, 0, 24] },
      { text: s.name || BLANK, bold: Boolean(s.name) },
      { text: s.position || BLANK, color: `#${COLOR.muted}`, margin: [0, 0, 0, 16] },
    ],
  });
  const rows: Node[] = [];
  for (let i = 0; i < sigs.length; i += 2) {
    const pair = sigs.slice(i, i + 2).map(one);
    rows.push({ columns: pair.length === 2 ? pair : [pair[0], { text: '' }], columnGap: 24 });
  }
  return { stack: rows, margin: [0, 24, 0, 0], unbreakable: true };
}

export async function renderPdf(o: ReportOutline): Promise<Buffer> {
  if (!fontsReady) {
    pdfmake.addFonts(Roboto);
    // Reports never load remote images/fonts; refuse any URL access.
    pdfmake.setUrlAccessPolicy?.(() => false);
    fontsReady = true;
  }
  const content: Node[] = [];
  for (const h of o.headerLines ?? []) content.push({ text: h, bold: true, alignment: 'center' });
  if (o.headerLines?.length) content.push({ text: ' ', margin: [0, 0, 0, 4] });
  content.push({ text: o.title, fontSize: FONT.title, bold: true, color: `#${COLOR.accent}`, alignment: 'center', margin: [0, 0, 0, o.subtitle ? 2 : 12] });
  if (o.subtitle) content.push({ text: o.subtitle, color: `#${COLOR.muted}`, alignment: 'center', margin: [0, 0, 0, 12] });
  for (const m of o.meta ?? []) content.push({ text: [{ text: `${m.label}: `, bold: true }, m.value], margin: [0, 0, 0, 2] });
  if (o.meta?.length) content.push({ text: ' ', margin: [0, 0, 0, 4] });
  for (const s of o.sections) {
    content.push({ text: s.heading, fontSize: FONT.heading, bold: true, color: `#${COLOR.accent}`, margin: [0, 10, 0, 6] });
    for (const b of s.blocks) content.push(...block(b));
  }
  if (o.signatures?.length) content.push(signatures(o.signatures));

  return pdfmake
    .createPdf({
      pageSize: { width: PAGE.widthIn * PT, height: PAGE.heightIn * PT },
      pageMargins: PAGE.marginIn * PT,
      defaultStyle: { font: 'Roboto', fontSize: FONT.body, color: `#${COLOR.text}`, lineHeight: 1.2 },
      info: { title: o.title },
      content,
    })
    .getBuffer();
}
