'use client';

import { kindOf, type FileKind } from '@/lib/files/accept';

export const KIND_ICON: Record<FileKind, string> = { pdf: '📕', docx: '📘', xlsx: '📗', csv: '📗', text: '📄' };

export function fileIcon(name: string, mediaType = ''): string {
  const k = kindOf(name, mediaType);
  return k ? KIND_ICON[k] : '📎';
}

type Props = {
  files: File[];
  onRemove: (index: number) => void;
  error: string | null;
};

/** Pending attachments (chips with ×) and the inline file error, shown above the message box. */
export function AttachmentBar({ files, onRemove, error }: Props) {
  if (!files.length && !error) return null;
  return (
    <div className="mb-2">
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              <span aria-hidden>{fileIcon(f.name, f.type)}</span>
              <span className="max-w-48 truncate">{f.name}</span>
              <button
                type="button"
                onClick={() => onRemove(i)}
                aria-label={`Remove ${f.name}`}
                className="ml-1 text-zinc-500 hover:text-red-600"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
