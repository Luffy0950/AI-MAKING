import type { UIMessage } from 'ai';
import type { ParsedFile } from '@/lib/report/math';
import { kindOf } from './accept';
import { describeFile, readCsv, readDocx, readXlsx, truncate } from './read';

type Part = UIMessage['parts'][number];
type FilePart = Extract<Part, { type: 'file' }>;

const textPart = (text: string): Part => ({ type: 'text', text });

export function dataUrlToBuffer(url: string): Buffer {
  const comma = url.indexOf(',');
  const meta = url.slice(0, comma);
  const data = url.slice(comma + 1);
  return meta.endsWith(';base64') ? Buffer.from(data, 'base64') : Buffer.from(decodeURIComponent(data));
}

/** Turns one live file part into what the model gets, plus parsed sheets for analyze_table. */
async function readLive(part: FilePart): Promise<{ part: Part; parsed?: ParsedFile }> {
  const name = part.filename || 'file';
  if (!part.url) {
    return {
      part: textPart(
        `[File ${name} was attached earlier but is no longer available. Ask the user to attach it again if needed.]`,
      ),
    };
  }
  const kind = kindOf(name, part.mediaType);
  try {
    if (kind === 'pdf') return { part: { ...part, mediaType: 'application/pdf' } };
    const buf = dataUrlToBuffer(part.url);
    const header = `--- File: ${name} ---\n`;
    if (kind === 'xlsx' || kind === 'csv') {
      const sheets = kind === 'xlsx' ? await readXlsx(buf) : readCsv(buf.toString('utf8'));
      const parsed: ParsedFile = { name, sheets };
      return { part: textPart(header + truncate(describeFile(parsed))), parsed };
    }
    if (kind === 'docx') return { part: textPart(header + truncate(await readDocx(buf))) };
    if (kind === 'text') return { part: textPart(header + truncate(buf.toString('utf8'))) };
    return { part: textPart(`[Could not read ${name}: unsupported file type]`) };
  } catch (err) {
    const reason = err instanceof Error ? err.message.split('\n')[0] : 'unknown error';
    return { part: textPart(`[Could not read ${name}: ${reason}]`) };
  }
}

/**
 * Prepares chat history for the model. Only the files of the most recent user
 * message that has attachments are sent in full; older attachments become a note.
 * Returns the parsed spreadsheets so analyze_table can use the full data.
 */
export async function prepareMessages(messages: UIMessage[]): Promise<{ messages: UIMessage[]; files: ParsedFile[] }> {
  let liveIdx = -1;
  messages.forEach((m, i) => {
    if (m.role === 'user' && m.parts.some((p) => p.type === 'file')) liveIdx = i;
  });

  const files: ParsedFile[] = [];
  const out = await Promise.all(
    messages.map(async (m, i) => {
      if (!m.parts.some((p) => p.type === 'file')) return m;
      const parts = await Promise.all(
        m.parts.map(async (p): Promise<Part> => {
          if (p.type !== 'file') return p;
          if (i !== liveIdx) {
            return p.url
              ? textPart(`[Earlier attachment ${p.filename || 'file'} — re-attach it to use it again]`)
              : (await readLive(p)).part;
          }
          const { part, parsed } = await readLive(p);
          if (parsed) files.push(parsed);
          return part;
        }),
      );
      return { ...m, parts };
    }),
  );
  return { messages: out, files };
}

/** Copy of the messages with file data removed, for saving in localStorage. */
export function stripFilesForStorage(messages: UIMessage[]): UIMessage[] {
  return messages.map((m) =>
    m.parts.some((p) => p.type === 'file')
      ? { ...m, parts: m.parts.map((p) => (p.type === 'file' ? { ...p, url: '' } : p)) }
      : m,
  );
}
