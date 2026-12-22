// @vitest-environment node
import { it, expect } from 'vitest';
import type { LanguageModelV4Prompt } from '@ai-sdk/provider';
import { renderPdf } from '@/lib/export/pdf';
import { pdfText, toBackupPrompt } from './backup-prompt';

const outline = { title: 'Water Interruption Advisory', sections: [{ heading: 'When', blocks: [{ type: 'paragraph' as const, text: 'January 8 in Dao and Cortes.' }] }] };

it('extracts text from a PDF', async () => {
  const text = await pdfText(await renderPdf(outline));
  expect(text).toContain('Water Interruption Advisory');
  expect(text).toContain('January 8 in Dao and Cortes.');
});

it('replaces PDF parts with their text for the backup model and keeps everything else', async () => {
  const pdf = await renderPdf(outline);
  const prompt: LanguageModelV4Prompt = [
    { role: 'system', content: 'rules' },
    {
      role: 'user',
      content: [
        { type: 'text', text: 'Summarize' },
        { type: 'file', filename: 'advisory.pdf', mediaType: 'application/pdf', data: { type: 'data', data: pdf.toString('base64') } },
        { type: 'file', filename: 'b.pdf', mediaType: 'application/pdf', data: { type: 'data', data: new Uint8Array(pdf) } },
      ],
    },
  ];
  const out = await toBackupPrompt(prompt);
  expect(out[0]).toEqual(prompt[0]);
  const parts = (out[1] as { content: { type: string; text?: string }[] }).content;
  expect(parts.map((p) => p.type)).toEqual(['text', 'text', 'text']);
  expect(parts[1].text).toContain('--- File: advisory.pdf');
  expect(parts[1].text).toContain('January 8 in Dao and Cortes.');
  expect(parts[2].text).toContain('January 8');
});

it('says so when a PDF has no text (scanned) or cannot be read', async () => {
  const out = await toBackupPrompt([
    { role: 'user', content: [{ type: 'file', filename: 'scan.pdf', mediaType: 'application/pdf', data: { type: 'data', data: 'bm90IGEgcGRm' } }] },
  ]);
  const text = (out[0] as { content: { text: string }[] }).content[0].text;
  expect(text).toContain('scan.pdf');
  expect(text).toMatch(/could not be read by the backup AI/);
});
