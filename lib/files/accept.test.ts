import { it, expect } from 'vitest';
import { checkFiles, kindOf, MAX_FILES, MAX_BYTES, ACCEPT } from './accept';

const MB = 1024 * 1024;

it('exposes the limits from the spec', () => {
  expect(MAX_FILES).toBe(5);
  expect(MAX_BYTES).toBe(10 * MB);
  expect(ACCEPT).toBe('.pdf,.docx,.xlsx,.csv,.txt,.md');
});

it('rejects more than 5 files counting ones already attached', () => {
  expect(checkFiles([{ name: 'a.pdf', size: 1 }, { name: 'b.pdf', size: 1 }], 4)).toBe(
    'You can attach up to 5 files per message.',
  );
});

it('rejects files over 10 MB', () => {
  expect(checkFiles([{ name: 'big.pdf', size: 11 * MB }], 0)).toBe('"big.pdf" is over 10 MB.');
});

it('rejects old Office formats and unsupported types', () => {
  expect(checkFiles([{ name: 'old.doc', size: 1 }], 0)).toBe('Please save it as .docx/.xlsx and attach again.');
  expect(checkFiles([{ name: 'old.XLS', size: 1 }], 0)).toBe('Please save it as .docx/.xlsx and attach again.');
  expect(checkFiles([{ name: 'pic.png', size: 1 }], 0)).toBe(
    '".png" files are not supported. Attach PDF, Word, Excel, CSV or text files.',
  );
});

it('accepts a valid set', () => {
  expect(
    checkFiles(
      [
        { name: 'a.pdf', size: MB },
        { name: 'b.DOCX', size: MB },
        { name: 'c.xlsx', size: MB },
        { name: 'd.csv', size: 1 },
        { name: 'e.md', size: 1 },
      ],
      0,
    ),
  ).toBeNull();
});

it('classifies files by extension, then media type', () => {
  expect(kindOf('x.pdf', '')).toBe('pdf');
  expect(kindOf('x.docx', '')).toBe('docx');
  expect(kindOf('x.xlsx', '')).toBe('xlsx');
  expect(kindOf('x.csv', '')).toBe('csv');
  expect(kindOf('notes.txt', '')).toBe('text');
  expect(kindOf('readme.md', '')).toBe('text');
  expect(kindOf('file', 'application/pdf')).toBe('pdf');
  expect(kindOf('pic.png', 'image/png')).toBeNull();
});
