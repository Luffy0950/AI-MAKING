import { it, expect } from 'vitest';
import { repairReportInput } from './repair';
import { ReportOutlineSchema } from './outline';

it('maps sloppy block type names to the real ones', async () => {
  const fixed = repairReportInput({
    title: 'R',
    sections: [
      {
        heading: 'A',
        blocks: [
          { type: 'p', text: 'x' },
          { type: 'Text', text: 'y' },
          { type: 'ul', items: ['a'] },
          { type: 'list', items: ['b'] },
          { type: 'ol', items: ['c'] },
          { type: 'Table', columns: ['a'], rows: [['1']] },
          { text: 'no type' },
          { items: ['no type'] },
        ],
      },
    ],
  });
  expect(ReportOutlineSchema.safeParse(fixed).success).toBe(true);
  expect((fixed as { sections: { blocks: { type: string }[] }[] }).sections[0].blocks.map((b) => b.type)).toEqual([
    'paragraph', 'paragraph', 'bullets', 'bullets', 'numbered', 'table', 'paragraph', 'bullets',
  ]);
});

it('turns numbers in tables, items and meta into strings', async () => {
  const fixed = repairReportInput({
    title: 'R',
    meta: [{ label: 'Hours', value: 14 }],
    sections: [{ heading: 'A', blocks: [{ type: 'table', columns: ['Day', 'Hours'], rows: [['Mon', 8]] }, { type: 'numbered', items: [1, 'two'] }] }],
  });
  expect(ReportOutlineSchema.safeParse(fixed).success).toBe(true);
});

it('leaves input it cannot understand alone', async () => {
  expect(repairReportInput('nope')).toBe('nope');
  expect(repairReportInput({ title: 'R' })).toEqual({ title: 'R' });
});

it('splits a row sent as one string when it splits into exactly one cell per column', async () => {
  const fixed = repairReportInput({
    title: 'R',
    sections: [{ heading: 'A', blocks: [{ columns: ['Day', 'Task', 'Hours'], rows: ['Mon,Fixed leak at Dao,8', 'Tue | Meeting | 6', 'Wed, paid ₱1,250, 2'] }] }],
  }) as { sections: { blocks: { type: string; rows: string[][] }[] }[] };
  const b = fixed.sections[0].blocks[0];
  expect(b.type).toBe('table');
  expect(b.rows[0]).toEqual(['Mon', 'Fixed leak at Dao', '8']);
  expect(b.rows[1]).toEqual(['Tue', 'Meeting', '6']);
  expect(b.rows[2]).toEqual(['Wed, paid ₱1,250, 2']); // ambiguous: left whole so validation asks the model to fix it
});

it('unwraps rows nested one level too deep', async () => {
  const fixed = repairReportInput({
    title: 'R',
    sections: [{ heading: 'A', blocks: [{ type: 'table', columns: ['Day', 'Hours'], rows: [[['Mon', '8'], ['Tue', 6]]] }] }],
  });
  expect(ReportOutlineSchema.parse(fixed).sections[0].blocks[0]).toEqual({ type: 'table', columns: ['Day', 'Hours'], rows: [['Mon', '8'], ['Tue', '6']] });
});

it('parses sections (or blocks) sent as a JSON string', async () => {
  const fixed = repairReportInput({
    title: 'R',
    sections: JSON.stringify([{ heading: 'A', blocks: JSON.stringify([{ type: 'p', text: 'x' }]) }]),
  });
  expect(ReportOutlineSchema.parse(fixed).sections[0].blocks[0]).toEqual({ type: 'paragraph', text: 'x' });
});

it('turns quoted JSON lists back into lists for any tool', async () => {
  const { repairToolInput } = await import('./repair');
  expect(repairToolInput('calculate', { operation: 'sum', values: '[8, 6]' })).toEqual({ operation: 'sum', values: [8, 6] });
  expect(repairToolInput('web_search', { query: '[draft] report' })).toEqual({ query: '[draft] report' });
  expect(repairToolInput('create_report', { title: 'R', sections: '[{"heading":"A","blocks":[{"type":"p","text":"x"}]}]' })).toEqual({
    title: 'R',
    sections: [{ heading: 'A', blocks: [{ type: 'paragraph', text: 'x' }] }],
  });
});
