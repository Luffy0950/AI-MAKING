import { it, expect } from 'vitest';
import { ReportOutlineSchema, validateOutline, slugify, type ReportOutline } from './outline';

const base: ReportOutline = {
  title: 'Weekly Report',
  sections: [{ heading: 'Activities', blocks: [{ type: 'paragraph', text: 'Fixed a leak.' }] }],
};

it('parses a valid outline', async () => {
  const full = {
    ...base,
    subtitle: 'Week 12',
    headerLines: ['BOHOL WATER'],
    meta: [{ label: 'Name', value: 'Juan' }],
    signatures: [{ label: 'Prepared by' }],
    revises: 'Old title',
  };
  expect(ReportOutlineSchema.parse(full)).toEqual(full);
});

it('flags a table row with the wrong number of cells', async () => {
  const o: ReportOutline = {
    title: 'T',
    sections: [
      {
        heading: 'Costs',
        blocks: [{ type: 'table', columns: ['a', 'b', 'c'], rows: [['1', '2', '3'], ['1', '2']] }],
      },
    ],
  };
  expect(validateOutline(o)).toEqual(['Section "Costs": table row 2 has 2 cells, expected 3']);
});

it('flags a report with no sections and a section with no blocks', async () => {
  expect(validateOutline({ title: 'T', sections: [] })).toEqual(['Report has no sections']);
  expect(validateOutline({ title: 'T', sections: [{ heading: 'Empty', blocks: [] }] })).toEqual([
    'Section "Empty" has no content',
  ]);
});

it('accepts a good outline', async () => {
  expect(validateOutline(base)).toEqual([]);
});

it('slugifies titles for filenames', async () => {
  expect(slugify('Weekly Report: Dec 15–19, 2026!')).toBe('weekly-report-dec-15-19-2026');
  expect(slugify('')).toBe('report');
});
