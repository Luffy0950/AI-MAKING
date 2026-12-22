import { it, expect, beforeEach } from 'vitest';
import type { UIMessage } from 'ai';
import { saveChat, listChats, type StoredChat } from './chat-store';
import { DISMISS_KEY, dismissImport, importLocalChats, pendingLocalChats } from './import-local';

const userMsg = (text: string): UIMessage => ({ id: 'u', role: 'user', parts: [{ type: 'text', text }] });
const chat = (id: string, updatedAt: number): StoredChat => ({ id, title: id, updatedAt, messages: [userMsg('hi')] });

beforeEach(() => {
  localStorage.clear();
  saveChat(chat('a', 3));
  saveChat(chat('b', 2));
  saveChat(chat('c', 1));
});

it('keeps only the chats that failed to save', async () => {
  const seen: string[] = [];
  const result = await importLocalChats(async (c) => {
    seen.push(c.id);
    if (c.id === 'b') throw new Error('nope');
  });
  expect(seen).toEqual(['c', 'b', 'a']);
  expect(result).toEqual({ moved: 2, failed: 1 });
  expect(listChats().map((c) => c.id)).toEqual(['b']);
});

it('saves oldest first so the newest chat ends up on top', async () => {
  const seen: number[] = [];
  await importLocalChats(async (c) => {
    seen.push(c.updatedAt);
  });
  expect(seen).toEqual([1, 2, 3]);
});

it('saves oldest first so the newest chat ends up on top', async () => {
  const seen: number[] = [];
  await importLocalChats(async (c) => {
    seen.push(c.updatedAt);
  });
  expect(seen).toEqual([1, 2, 3]);
});

it('leaves an empty list when everything saved', async () => {
  const result = await importLocalChats(async () => {});
  expect(result).toEqual({ moved: 3, failed: 0 });
  expect(localStorage.getItem('ai-assistant:chats')).toBe('[]');
});

it('hides the chats after dismiss but does not delete them', async () => {
  expect(pendingLocalChats()).toHaveLength(3);
  dismissImport();
  expect(localStorage.getItem(DISMISS_KEY)).not.toBeNull();
  expect(pendingLocalChats()).toEqual([]);
  expect(listChats()).toHaveLength(3);
});
