import type { UIMessage } from 'ai';

export type StoredChat = { id: string; title: string; updatedAt: number; messages: UIMessage[] };

const KEY = 'ai-assistant:chats';
const TITLE_MAX = 40;

function isStoredChat(value: unknown): value is StoredChat {
  if (!value || typeof value !== 'object') return false;
  const c = value as Partial<StoredChat>;
  return typeof c.id === 'string' && typeof c.updatedAt === 'number' && Array.isArray(c.messages);
}

function readAll(): StoredChat[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isStoredChat) : [];
  } catch {
    return [];
  }
}

function writeAll(chats: StoredChat[]): void {
  localStorage.setItem(KEY, JSON.stringify(chats));
}

export function listChats(): StoredChat[] {
  return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadChat(id: string): StoredChat | undefined {
  return readAll().find((c) => c.id === id);
}

export function saveChat(chat: StoredChat): void {
  writeAll([...readAll().filter((c) => c.id !== chat.id), chat]);
}

export function deleteChat(id: string): void {
  writeAll(readAll().filter((c) => c.id !== id));
}

export function titleFrom(messages: UIMessage[]): string {
  const first = messages.find((m) => m.role === 'user');
  const text = first?.parts
    .map((p) => (p.type === 'text' ? p.text : ''))
    .join(' ')
    .trim();
  if (!text) {
    const file = first?.parts.find((p) => p.type === 'file');
    return (file?.type === 'file' && file.filename) || 'New chat';
  }
  return text.length > TITLE_MAX ? text.slice(0, TITLE_MAX) + '…' : text;
}

export function removeLocalChats(ids: string[]): void {
  const gone = new Set(ids);
  writeAll(readAll().filter((c) => !gone.has(c.id)));
}
