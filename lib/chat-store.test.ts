import { it, expect, beforeEach } from 'vitest';
import type { UIMessage } from 'ai';
import { listChats, loadChat, saveChat, deleteChat, titleFrom, type StoredChat } from './chat-store';

const userMsg = (text: string): UIMessage => ({ id: 'u', role: 'user', parts: [{ type: 'text', text }] });
const chat = (id: string, updatedAt: number): StoredChat => ({ id, title: id, updatedAt, messages: [userMsg('hi')] });

beforeEach(() => localStorage.clear());

it('round-trips a saved chat', () => {
  saveChat(chat('a', 1));
  expect(loadChat('a')).toEqual(chat('a', 1));
});

it('lists newest first', () => {
  saveChat(chat('old', 1));
  saveChat(chat('new', 2));
  expect(listChats().map((c) => c.id)).toEqual(['new', 'old']);
});

it('replaces a chat saved twice with the same id', () => {
  saveChat(chat('a', 1));
  saveChat({ ...chat('a', 5), title: 'updated' });
  expect(listChats()).toHaveLength(1);
  expect(loadChat('a')?.title).toBe('updated');
});

it('deletes a chat', () => {
  saveChat(chat('a', 1));
  deleteChat('a');
  expect(loadChat('a')).toBeUndefined();
});

it('returns [] for corrupt storage without throwing', () => {
  localStorage.setItem('ai-assistant:chats', '{not json');
  expect(listChats()).toEqual([]);
  localStorage.setItem('ai-assistant:chats', '{"a":1}');
  expect(listChats()).toEqual([]);
});

it('skips stored entries with the wrong shape', () => {
  localStorage.setItem('ai-assistant:chats', JSON.stringify([null, {}, { id: 'x', updatedAt: 'no', messages: [] }, chat('ok', 1)]));
  expect(listChats().map((c) => c.id)).toEqual(['ok']);
});

it('builds titles from the first user message', () => {
  expect(titleFrom([userMsg('x'.repeat(60))])).toBe('x'.repeat(40) + '…');
  expect(titleFrom([userMsg('  short  ')])).toBe('short');
  expect(titleFrom([])).toBe('New chat');
});

it('titles a file-only chat with the file name', () => {
  const m = { id: 'u', role: 'user', parts: [{ type: 'text', text: '' }, { type: 'file', mediaType: 'text/csv', filename: 'inventory.csv', url: '' }] } as UIMessage;
  expect(titleFrom([m])).toBe('inventory.csv');
});
