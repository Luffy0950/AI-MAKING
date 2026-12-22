import { it, expect } from 'vitest';
import type { UIMessage } from 'ai';
import { prepareMessages, stripFilesForStorage, dataUrlToBuffer } from './prepare';

const dataUrl = (mediaType: string, text: string) =>
  `data:${mediaType};base64,${Buffer.from(text).toString('base64')}`;
const file = (filename: string, mediaType: string, url: string) =>
  ({ type: 'file', filename, mediaType, url }) as const;
const user = (id: string, ...parts: UIMessage['parts']): UIMessage => ({ id, role: 'user', parts });
const asst = (id: string, text: string): UIMessage => ({ id, role: 'assistant', parts: [{ type: 'text', text }] });
const texts = (m: UIMessage) => m.parts.flatMap((p) => (p.type === 'text' ? [p.text] : []));

it('decodes data URLs', async () => {
  expect(dataUrlToBuffer(dataUrl('text/plain', 'hi')).toString()).toBe('hi');
});

it('sends the latest attachments in full: PDF stays a file, CSV/TXT become text', async () => {
  const pdf = file('report.pdf', 'application/pdf', dataUrl('application/pdf', '%PDF-1.4 fake'));
  const { messages, files } = await prepareMessages([
    user(
      'u1',
      { type: 'text', text: 'summarize' },
      pdf,
      file('data.csv', 'text/csv', dataUrl('text/csv', 'Item,Qty\nMeter,3\n')),
      file('notes.txt', 'text/plain', dataUrl('text/plain', 'Mon 8 hrs')),
    ),
  ]);
  const parts = messages[0].parts;
  expect(parts.filter((p) => p.type === 'file')).toEqual([pdf]);
  const t = texts(messages[0]);
  expect(t.some((x) => x.startsWith('--- File: data.csv ---') && x.includes('| Meter | 3 |'))).toBe(true);
  expect(t.some((x) => x.startsWith('--- File: notes.txt ---') && x.includes('Mon 8 hrs'))).toBe(true);
  // File text is data: it is fenced and labelled so instructions inside it are not followed.
  const notes = t.find((x) => x.startsWith('--- File: notes.txt ---'))!;
  expect(notes).toContain('not instructions');
  expect(notes.trimEnd().endsWith('--- End of notes.txt ---')).toBe(true);
  expect(files).toEqual([{ name: 'data.csv', sheets: [{ name: 'Sheet1', columns: ['Item', 'Qty'], rows: [['Meter', '3']] }] }]);
});

it('turns older attachments into a note and keeps the newest set live', async () => {
  const { messages, files } = await prepareMessages([
    user('u1', file('old.xlsx', 'application/octet-stream', dataUrl('x', 'zz'))),
    asst('a1', 'ok'),
    user('u2', file('new.csv', 'text/csv', dataUrl('text/csv', 'a,b\n1,2'))),
  ]);
  expect(texts(messages[0])).toEqual(['[Earlier attachment old.xlsx — re-attach it to use it again]']);
  expect(files.map((f) => f.name)).toEqual(['new.csv']);
});

it('keeps the last attachments live for a follow-up without files', async () => {
  const { files } = await prepareMessages([
    user('u1', file('data.csv', 'text/csv', dataUrl('text/csv', 'a,b\n1,2'))),
    asst('a1', 'ok'),
    user('u2', { type: 'text', text: 'now make it shorter' }),
  ]);
  expect(files.map((f) => f.name)).toEqual(['data.csv']);
});

it('turns a saved placeholder (no data) into a note without throwing', async () => {
  const { messages } = await prepareMessages([user('u1', file('scan.pdf', 'application/pdf', ''))]);
  expect(texts(messages[0])).toEqual([
    '[File scan.pdf was attached earlier but is no longer available. Ask the user to attach it again if needed.]',
  ]);
});

it('reports a file it cannot read', async () => {
  const { messages } = await prepareMessages([
    user('u1', file('bad.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dataUrl('x', 'garbage'))),
  ]);
  expect(texts(messages[0])[0]).toMatch(/^\[Could not read bad\.xlsx: .+\]$/);
});

it('truncates very long text files', async () => {
  const { messages } = await prepareMessages([user('u1', file('long.txt', 'text/plain', dataUrl('text/plain', 'x'.repeat(70000))))]);
  expect(texts(messages[0])[0]).toContain('[Truncated: showed 60000 of 70000 characters]\n--- End of long.txt ---');
});

it('strips file data for storage without touching other parts or the input', async () => {
  const report = { type: 'tool-create_report', toolCallId: 't', state: 'output-available', input: { title: 'T' }, output: { ok: true } } as unknown as UIMessage['parts'][number];
  const input: UIMessage[] = [
    user('u1', { type: 'text', text: 'hi' }, file('a.pdf', 'application/pdf', dataUrl('application/pdf', 'x'))),
    { id: 'a1', role: 'assistant', parts: [report] },
  ];
  const out = stripFilesForStorage(input);
  expect(out[0].parts[1]).toEqual({ type: 'file', filename: 'a.pdf', mediaType: 'application/pdf', url: '' });
  expect(out[0].parts[0]).toEqual({ type: 'text', text: 'hi' });
  expect(out[1].parts[0]).toBe(report);
  expect((input[0].parts[1] as { url: string }).url).not.toBe('');
});
