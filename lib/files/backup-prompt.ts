import type { LanguageModelV4Prompt } from '@ai-sdk/provider';
import { extractText, getDocumentProxy } from 'unpdf';
import { truncate } from './read';

/** All text in a PDF, pages joined. Empty for scanned (image-only) PDFs. */
export async function pdfText(bytes: Uint8Array): Promise<string> {
  const doc = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(doc, { mergePages: true });
  return text.trim();
}

type FileData = { type: string; data?: Uint8Array | string; url?: URL | string; text?: string };

function bytesOf(d: FileData): Uint8Array | null {
  if (d.type === 'data' && d.data instanceof Uint8Array) return d.data;
  if (d.type === 'data' && typeof d.data === 'string') return Buffer.from(d.data, 'base64');
  const url = d.type === 'url' ? String(d.url ?? '') : '';
  if (url.startsWith('data:')) return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  return null;
}

/**
 * The backup AI (OpenRouter's free text models) can't read PDFs, so each PDF part becomes a text part with the PDF's text.
 * Everything else is unchanged.
 */
export async function toBackupPrompt(prompt: LanguageModelV4Prompt): Promise<LanguageModelV4Prompt> {
  return Promise.all(
    prompt.map(async (msg) => {
      if (msg.role !== 'user') return msg;
      const content = await Promise.all(
        msg.content.map(async (part) => {
          if (part.type !== 'file' || part.mediaType !== 'application/pdf') return part;
          const name = part.filename ?? 'file.pdf';
          const data = part.data as FileData;
          let text = data.type === 'text' ? (data.text ?? '') : '';
          try {
            const bytes = bytesOf(data);
            if (bytes) text = await pdfText(bytes);
          } catch {
            text = '';
          }
          return {
            type: 'text' as const,
            text: text
              ? `--- File: ${name} (text extracted from the PDF) ---\n${truncate(text)}`
              : `[${name} could not be read by the backup AI (it may be a scanned PDF). Tell the user to try again in a minute, when the main AI is available.]`,
          };
        }),
      );
      return { ...msg, content };
    }),
  );
}
