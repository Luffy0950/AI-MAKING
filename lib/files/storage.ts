import type { UIMessage } from 'ai';

/** Copy of the messages with file data removed, for saving in localStorage. */
export function stripFilesForStorage(messages: UIMessage[]): UIMessage[] {
  return messages.map((m) =>
    m.parts.some((p) => p.type === 'file')
      ? { ...m, parts: m.parts.map((p) => (p.type === 'file' ? { ...p, url: '' } : p)) }
      : m,
  );
}
