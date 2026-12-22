// @vitest-environment node
import type { Db } from '@/lib/db/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, setDbForTests } from '@/lib/db/connection';
import { createUser } from '@/lib/db/users';
import { listChats } from '@/lib/db/chats';
import { createSession, SESSION_COOKIE } from '@/lib/auth/sessions';
import { GET as list } from './route';
import { GET as get, PUT as put, DELETE as del } from './[id]/route';

let db: Db;
let ann: string;
let ann2: string;
let bob: string;
beforeEach(async () => {
  db = await openDb(':memory:');
  setDbForTests(db);
  const mk = async (u: string) => {
    const user = await createUser(db, { username: u, displayName: u, password: 'password1', role: 'user', mustChangePassword: false });
    return { id: user.id, cookie: `${SESSION_COOKIE}=${await createSession(db, user.id)}` };
  };
  const A = await mk('ann');
  ann = A.cookie;
  ann2 = A.id;
  bob = (await mk('bob')).cookie;
});

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const req = (method: string, cookie?: string, body?: string) =>
  new Request('http://x/api/chats/c1', { method, headers: cookie ? { cookie } : {}, body });
const msgs = { messages: [{ id: 'm1', role: 'user', parts: [{ type: 'text', text: 'hi' }] }] };

describe('chats routes', () => {
  it('401 without a cookie on all four', async () => {
    expect((await list(req('GET'))).status).toBe(401);
    expect((await get(req('GET'), ctx('c1'))).status).toBe(401);
    expect((await put(req('PUT', undefined, JSON.stringify(msgs)), ctx('c1'))).status).toBe(401);
    expect((await del(req('DELETE'), ctx('c1'))).status).toBe(401);
  });

  it('rejects bad bodies and saves nothing', async () => {
    const bad = await put(req('PUT', ann, '{bad'), ctx('c1'));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: 'Invalid chat.' });
    expect(await listChats(db, ann2)).toEqual([]);
    expect((await put(req('PUT', ann, JSON.stringify({ messages: 'x' })), ctx('c1'))).status).toBe(400);
    expect(await listChats(db, ann2)).toEqual([]);
    const wrong = { messages: [{ id: 'm', role: 'robot', parts: [] }] };
    expect((await put(req('PUT', ann, JSON.stringify(wrong)), ctx('c1'))).status).toBe(400);
    const big = ' '.repeat(4 * 1024 * 1024 + 1);
    const res = await put(req('PUT', ann, big), ctx('c1'));
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: 'This chat is too big to save (over 4 MB). Start a new chat.' });
    expect(await listChats(db, ann2)).toEqual([]);
  });

  it('saves, lists, loads and deletes', async () => {
    const ok = await put(req('PUT', ann, JSON.stringify(msgs)), ctx('c1'));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true });
    const l = await (await list(req('GET', ann))).json();
    expect(l.chats).toHaveLength(1);
    expect(l.chats[0]).toMatchObject({ id: 'c1', title: 'hi' });
    const g = await (await get(req('GET', ann), ctx('c1'))).json();
    expect(g.chat.messages).toEqual(msgs.messages);
    expect((await del(req('DELETE', ann), ctx('c1'))).status).toBe(200);
    expect((await get(req('GET', ann), ctx('c1'))).status).toBe(404);
  });

  it('another user gets 404 for get, put and delete', async () => {
    await put(req('PUT', ann, JSON.stringify(msgs)), ctx('c1'));
    const res = await get(req('GET', bob), ctx('c1'));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Chat not found.' });
    expect((await put(req('PUT', bob, JSON.stringify(msgs)), ctx('c1'))).status).toBe(404);
    expect((await del(req('DELETE', bob), ctx('c1'))).status).toBe(404);
    expect(await listChats(db, ann2)).toHaveLength(1);
  });
});
