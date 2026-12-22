// @vitest-environment node
import type { Db } from '@/lib/db/client';
import { beforeEach, describe, expect, it } from 'vitest';
import type { UIMessage } from 'ai';
import { openDb } from './connection';
import { createUser } from './users';
import { deleteChat, listChats, loadChat, saveChat } from './chats';

let db: Db;
let a: string;
let b: string;
beforeEach(async () => {
  db = await openDb(':memory:');
  const mk = async (u: string) =>
    (await createUser(db, { username: u, displayName: u, password: 'password1', role: 'user', mustChangePassword: false })).id;
  a = await mk('ann');
  b = await mk('bob');
});

const user = (id: string, text: string): UIMessage => ({ id, role: 'user', parts: [{ type: 'text', text }] });
const count = async () => (await db.get('SELECT COUNT(*) AS n FROM messages') as { n: number }).n;

describe('chats data layer', () => {
  it('round-trips messages in order with metadata and tool parts', async () => {
    const msgs = [
      user('m1', 'hello there'),
      {
        id: 'm2',
        role: 'assistant',
        metadata: { backup: 'OpenRouter' },
        parts: [
          { type: 'tool-search', toolCallId: 't1', state: 'output-available', input: { q: 'x' }, output: 'ok' },
          { type: 'text', text: 'hi' },
        ],
      } as unknown as UIMessage,
    ];
    expect(await saveChat(db, a, { id: 'c1', messages: msgs }, 100)).toBe('saved');
    const chat = (await loadChat(db, a, 'c1'))!;
    expect(chat.messages).toEqual(msgs);
    expect(chat.messages[0]).not.toHaveProperty('metadata');
    expect(chat.title).toBe('hello there');
    expect(chat.updatedAt).toBe(100);
  });

  it('replaces messages on a second save and keeps created_at', async () => {
    await saveChat(db, a, { id: 'c1', messages: [user('m1', 'one'), user('m2', 'two')] }, 100);
    await saveChat(db, a, { id: 'c1', messages: [user('m1', 'one')] }, 200);
    expect((await loadChat(db, a, 'c1'))!.messages).toHaveLength(1);
    expect(await count()).toBe(1);
    const row = await db.get('SELECT created_at, updated_at FROM chats WHERE id = ?', 'c1') as {
      created_at: number;
      updated_at: number;
    };
    expect(row).toEqual({ created_at: 100, updated_at: 200 });
  });

  it('lists newest first and only this user\'s chats', async () => {
    await saveChat(db, a, { id: 'old', messages: [user('m', 'old')] }, 100);
    await saveChat(db, a, { id: 'new', messages: [user('m', 'new')] }, 200);
    await saveChat(db, b, { id: 'other', messages: [user('m', 'other')] }, 300);
    expect(await listChats(db, a)).toEqual([
      { id: 'new', title: 'new', updatedAt: 200 },
      { id: 'old', title: 'old', updatedAt: 100 },
    ]);
  });

  it('never lets another user touch a chat', async () => {
    await saveChat(db, a, { id: 'c1', messages: [user('m1', 'mine')] }, 100);
    expect(await saveChat(db, b, { id: 'c1', messages: [user('x', 'hijack')] }, 200)).toBe('not_found');
    expect((await loadChat(db, a, 'c1'))!.messages).toEqual([user('m1', 'mine')]);
    expect((await loadChat(db, a, 'c1'))!.updatedAt).toBe(100);
    expect(await loadChat(db, b, 'c1')).toBeNull();
    expect(await deleteChat(db, b, 'c1')).toBe(false);
    expect(await loadChat(db, a, 'c1')).not.toBeNull();
  });

  it('deleting a chat removes its messages', async () => {
    await saveChat(db, a, { id: 'c1', messages: [user('m1', 'x'), user('m2', 'y')] });
    expect(await count()).toBe(2);
    expect(await deleteChat(db, a, 'c1')).toBe(true);
    expect(await count()).toBe(0);
    expect(await deleteChat(db, a, 'c1')).toBe(false);
  });
});
