// @vitest-environment node
import { beforeEach, expect, it } from 'vitest';
import { openDb, setDbForTests } from '@/lib/db/connection';
import { createUser } from '@/lib/db/users';
import { saveChat } from '@/lib/db/chats';
import { createSession, SESSION_COOKIE } from '@/lib/auth/sessions';
import { GET, POST } from './route';
import { GET as usage } from '../admin/usage/route';

const CHAT = '11111111-1111-4111-8111-111111111111';
let ann: string;
let bob: string;
beforeEach(async () => {
  const db = await openDb(':memory:');
  setDbForTests(db);
  const mk = async (u: string, role: 'admin' | 'user') => {
    const user = await createUser(db, { username: u, displayName: u, password: 'password1', role, mustChangePassword: false });
    return { id: user.id, cookie: `${SESSION_COOKIE}=${await createSession(db, user.id)}` };
  };
  const a = await mk('ann', 'admin');
  ann = a.cookie;
  bob = (await mk('bob', 'user')).cookie;
  await saveChat(db, a.id, { id: CHAT, messages: [{ id: 'a1', role: 'assistant', parts: [{ type: 'text', text: 'hi' }] }] });
});

const post = (cookie: string, body: unknown) =>
  POST(new Request('http://x/api/feedback', { method: 'POST', headers: { cookie }, body: JSON.stringify(body) }));
const get = (cookie: string) => GET(new Request(`http://x/api/feedback?chatId=${CHAT}`, { headers: { cookie } }));

it('saves a thumbs up and reads it back', async () => {
  expect((await post(ann, { chatId: CHAT, messageId: 'a1', rating: 'up' })).status).toBe(200);
  expect(await (await get(ann)).json()).toEqual({ ratings: { a1: 'up' } });
});

it('rejects bad input and other people', async () => {
  expect((await post(ann, { chatId: CHAT, messageId: 'a1', rating: 'meh' })).status).toBe(400);
  expect((await post(bob, { chatId: CHAT, messageId: 'a1', rating: 'up' })).status).toBe(404);
  expect((await GET(new Request(`http://x/api/feedback?chatId=${CHAT}`))).status).toBe(401);
});

it('shows usage to admins only', async () => {
  expect((await usage(new Request('http://x/api/admin/usage', { headers: { cookie: bob } }))).status).toBe(403);
  const res = await usage(new Request('http://x/api/admin/usage', { headers: { cookie: ann } }));
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ people: [], recentErrors: [], feedback: { up: 0, down: 0 } });
});
