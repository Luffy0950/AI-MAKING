import { it, expect } from 'vitest';
import { checkFiles, kindOf, MAX_FILES, MAX_BYTES, ACCEPT } from './accept';

const MB = 1024 * 1024;

it('exposes the limits from the spec', async () => {
  expect(MAX_FILES).toBe(5);
  expect(MAX_BYTES).toBe(3 * MB);
  expect(ACCEPT).toBe('.pdf,.docx,.xlsx,.csv,.txt,.md');
});

it('rejects more than 5 files counting ones already attached', async () => {
  const four = Array.from({ length: 4 }, () => ({ size: 1 }));
  expect(checkFiles([{ name: 'a.pdf', size: 1 }, { name: 'b.pdf', size: 1 }], four)).toBe(
    'You can attach up to 5 files per message.',
  );
});

it('rejects files over 3 MB', async () => {
  expect(checkFiles([{ name: 'big.pdf', size: 3 * MB + 1 }], [])).toBe('"big.pdf" is over 3 MB.');
});

it('rejects files that together go over 3 MB in one message', async () => {
  expect(checkFiles([{ name: 'b.pdf', size: 2 * MB }], [{ size: 1.5 * MB }])).toBe(
    'Files in one message can add up to 3 MB. Send the rest in the next message.',
  );
  expect(checkFiles([{ name: 'b.pdf', size: MB }], [{ size: MB }])).toBeNull();
});

it('rejects old Office formats and unsupported types', async () => {
  expect(checkFiles([{ name: 'old.doc', size: 1 }], [])).toBe('Please save it as .docx/.xlsx and attach again.');
  expect(checkFiles([{ name: 'old.XLS', size: 1 }], [])).toBe('Please save it as .docx/.xlsx and attach again.');
  expect(checkFiles([{ name: 'pic.png', size: 1 }], [])).toBe(
    '".png" files are not supported. Attach PDF, Word, Excel, CSV or text files.',
  );
});

it('accepts a valid set', async () => {
  expect(
    checkFiles(
      [
        { name: 'a.pdf', size: MB / 2 },
        { name: 'b.DOCX', size: MB / 2 },
        { name: 'c.xlsx', size: MB / 2 },
        { name: 'd.csv', size: 1 },
        { name: 'e.md', size: 1 },
      ],
      [],
    ),
  ).toBeNull();
});

it('classifies files by extension, then media type', async () => {
  expect(kindOf('x.pdf', '')).toBe('pdf');
  expect(kindOf('x.docx', '')).toBe('docx');
  expect(kindOf('x.xlsx', '')).toBe('xlsx');
  expect(kindOf('x.csv', '')).toBe('csv');
  expect(kindOf('notes.txt', '')).toBe('text');
  expect(kindOf('readme.md', '')).toBe('text');
  expect(kindOf('file', 'application/pdf')).toBe('pdf');
  expect(kindOf('pic.png', 'image/png')).toBeNull();
});
