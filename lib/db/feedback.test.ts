// @vitest-environment node
import type { Db } from '@/lib/db/client';
import { beforeEach, expect, it } from 'vitest';
import type { UIMessage } from 'ai';
import { openDb } from './connection';
import { createUser } from './users';
import { saveChat } from './chats';
import { listFeedback, setFeedback } from './feedback';

let db: Db;
let ann: string;
let bob: string;
const CHAT = '11111111-1111-4111-8111-111111111111';
beforeEach(async () => {
  db = await openDb(':memory:');
  const mk = async (u: string) =>
    (await createUser(db, { username: u, displayName: u, password: 'password1', role: 'user', mustChangePassword: false })).id;
  ann = await mk('ann');
  bob = await mk('bob');
  const msgs: UIMessage[] = [
    { id: 'q1', role: 'user', parts: [{ type: 'text', text: 'hi' }] },
    { id: 'a1', role: 'assistant', parts: [{ type: 'text', text: 'hello' }] },
  ];
  await saveChat(db, ann, { id: CHAT, messages: msgs });
});

it('saves, changes and clears a rating on an answer', async () => {
  expect(await setFeedback(db, ann, { chatId: CHAT, messageId: 'a1', rating: 'up' })).toBe('saved');
  expect(await listFeedback(db, ann, CHAT)).toEqual({ a1: 'up' });
  await setFeedback(db, ann, { chatId: CHAT, messageId: 'a1', rating: 'down' });
  expect(await listFeedback(db, ann, CHAT)).toEqual({ a1: 'down' });
  await setFeedback(db, ann, { chatId: CHAT, messageId: 'a1', rating: null });
  expect(await listFeedback(db, ann, CHAT)).toEqual({});
});

it("won't let someone rate or read another person's chat", async () => {
  expect(await setFeedback(db, bob, { chatId: CHAT, messageId: 'a1', rating: 'up' })).toBe('not_found');
  await setFeedback(db, ann, { chatId: CHAT, messageId: 'a1', rating: 'up' });
  expect(await listFeedback(db, bob, CHAT)).toEqual({});
});
