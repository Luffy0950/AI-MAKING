import type { UIMessage } from 'ai';

/** Copy of the messages with file data removed, for saving in localStorage. */
export function stripFilesForStorage(messages: UIMessage[]): UIMessage[] {
  return messages.map((m) =>
    m.parts.some((p) => p.type === 'file')
      ? { ...m, parts: m.parts.map((p) => (p.type === 'file' ? { ...p, url: '' } : p)) }
      : m,
  );
}

/**
 * Copy of the messages for a chat request: only the newest message with attachments keeps its file data.
 * The server reads just that one, and older files would push the request past the hosting upload limit.
 */
export function dropOlderFileData(messages: UIMessage[]): UIMessage[] {
  let newest = -1;
  messages.forEach((m, i) => {
    if (m.role === 'user' && m.parts.some((p) => p.type === 'file')) newest = i;
  });
  return messages.map((m, i) => (i < newest ? stripFilesForStorage([m])[0] : m));
}
