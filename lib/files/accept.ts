export const MAX_FILES = 5;
// Vercel takes at most 4.5 MB per request, and a file grows by a third when sent, so 3 MB of files per message.
export const MAX_BYTES = 3 * 1024 * 1024;
export const ACCEPT = '.pdf,.docx,.xlsx,.csv,.txt,.md';

export type FileKind = 'pdf' | 'docx' | 'xlsx' | 'csv' | 'text';

const BY_EXT: Record<string, FileKind> = {
  pdf: 'pdf',
  docx: 'docx',
  xlsx: 'xlsx',
  csv: 'csv',
  txt: 'text',
  md: 'text',
};

const BY_MEDIA: Record<string, FileKind> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/csv': 'csv',
  'text/plain': 'text',
  'text/markdown': 'text',
};

const ext = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');

/** What kind of file this is, by extension first, then media type. Null if unsupported. */
export function kindOf(name: string, mediaType: string): FileKind | null {
  return BY_EXT[ext(name)] ?? BY_MEDIA[mediaType] ?? null;
}

/** Browser-side check before sending. Returns an error message, or null when all files are fine. */
export function checkFiles(files: { name: string; size: number }[], attached: { size: number }[]): string | null {
  if (files.length + attached.length > MAX_FILES) return `You can attach up to ${MAX_FILES} files per message.`;
  for (const f of files) {
    const e = ext(f.name);
    if (e === 'doc' || e === 'xls') return 'Please save it as .docx/.xlsx and attach again.';
    if (!BY_EXT[e]) return `".${e || f.name}" files are not supported. Attach PDF, Word, Excel, CSV or text files.`;
    if (f.size > MAX_BYTES) return `"${f.name}" is over 3 MB.`;
  }
  const total = [...files, ...attached].reduce((sum, f) => sum + f.size, 0);
  if (total > MAX_BYTES) return 'Files in one message can add up to 3 MB. Send the rest in the next message.';
  return null;
}
