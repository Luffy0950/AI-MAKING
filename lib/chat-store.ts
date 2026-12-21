import type { UIMessage } from 'ai';

export type StoredChat = { id: string; title: string; updatedAt: number; messages: UIMessage[] };

const KEY = 'ai-assistant:chats';
const TITLE_MAX = 40;

function readAll(): StoredChat[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as StoredChat[]) : [];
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
  if (!text) return 'New chat';
  return text.length > TITLE_MAX ? text.slice(0, TITLE_MAX) + '…' : text;
}
