// @vitest-environment node
import { beforeEach, expect, it } from 'vitest';
import type { UIMessage } from 'ai';
import { openDb } from './connection';
import { createUser } from './users';
import { saveChat } from './chats';
import { listFeedback, setFeedback } from './feedback';

let db: ReturnType<typeof openDb>;
let ann: string;
let bob: string;
const CHAT = '11111111-1111-4111-8111-111111111111';
beforeEach(() => {
  db = openDb(':memory:');
  const mk = (u: string) =>
    createUser(db, { username: u, displayName: u, password: 'password1', role: 'user', mustChangePassword: false }).id;
  ann = mk('ann');
  bob = mk('bob');
  const msgs: UIMessage[] = [
    { id: 'q1', role: 'user', parts: [{ type: 'text', text: 'hi' }] },
    { id: 'a1', role: 'assistant', parts: [{ type: 'text', text: 'hello' }] },
  ];
  saveChat(db, ann, { id: CHAT, messages: msgs });
});

it('saves, changes and clears a rating on an answer', () => {
  expect(setFeedback(db, ann, { chatId: CHAT, messageId: 'a1', rating: 'up' })).toBe('saved');
  expect(listFeedback(db, ann, CHAT)).toEqual({ a1: 'up' });
  setFeedback(db, ann, { chatId: CHAT, messageId: 'a1', rating: 'down' });
  expect(listFeedback(db, ann, CHAT)).toEqual({ a1: 'down' });
  setFeedback(db, ann, { chatId: CHAT, messageId: 'a1', rating: null });
  expect(listFeedback(db, ann, CHAT)).toEqual({});
});

it("won't let someone rate or read another person's chat", () => {
  expect(setFeedback(db, bob, { chatId: CHAT, messageId: 'a1', rating: 'up' })).toBe('not_found');
  setFeedback(db, ann, { chatId: CHAT, messageId: 'a1', rating: 'up' });
  expect(listFeedback(db, bob, CHAT)).toEqual({});
});
