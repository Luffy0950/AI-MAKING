import { z } from 'zod';

const BlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), text: z.string() }),
  z.object({ type: z.literal('bullets'), items: z.array(z.string()) }),
  z.object({ type: z.literal('numbered'), items: z.array(z.string()) }),
  z.object({ type: z.literal('table'), columns: z.array(z.string()), rows: z.array(z.array(z.string())).describe('Each row is an array of cell strings, one per column, e.g. [["Mon", "Leak repair", "8"]].') }),
]);

export const ReportOutlineSchema = z.object({
  title: z.string().describe('Report title'),
  subtitle: z.string().optional().describe('e.g. "Week 12 · December 15–19, 2026"'),
  headerLines: z.array(z.string()).optional().describe('Fixed lines above the title, e.g. organization name'),
  meta: z
    .array(z.object({ label: z.string(), value: z.string() }))
    .optional()
    .describe('Label/value lines, e.g. Name, Department, Period'),
  sections: z.array(z.object({ heading: z.string(), blocks: z.array(BlockSchema) })),
  signatures: z
    .array(z.object({ label: z.string(), name: z.string().optional(), position: z.string().optional() }))
    .optional()
    .describe('Signature block, e.g. Prepared by / Noted by. Leave name/position out if unknown.'),
  revises: z.string().optional().describe('When revising an earlier report, its exact title'),
});

export type ReportOutline = z.infer<typeof ReportOutlineSchema>;
export type Block = ReportOutline['sections'][number]['blocks'][number];

/** Problems the model should fix before the report is shown. Empty array = fine. */
export function validateOutline(o: ReportOutline): string[] {
  if (o.sections.length === 0) return ['Report has no sections'];
  const problems: string[] = [];
  for (const s of o.sections) {
    if (s.blocks.length === 0) problems.push(`Section "${s.heading}" has no content`);
    for (const b of s.blocks) {
      if (b.type !== 'table') continue;
      b.rows.forEach((row, i) => {
        if (row.length !== b.columns.length) {
          problems.push(`Section "${s.heading}": table row ${i + 1} has ${row.length} cells, expected ${b.columns.length}`);
        }
      });
    }
  }
  return problems;
}

/** Safe lowercase filename stem from a title. */
export function slugify(title: string): string {
  const slug = title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'report';
}
