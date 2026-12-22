// @vitest-environment node
import type { Db } from '@/lib/db/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, setDbForTests } from '@/lib/db/connection';
import { createUser } from '@/lib/db/users';
import { createSession, SESSION_COOKIE } from '@/lib/auth/sessions';
import { POST as login } from './login/route';
import { POST as logout } from './logout/route';
import { GET as me } from './me/route';
import { POST as changePassword } from './password/route';
import { POST as chat } from '../chat/route';
import { POST as exportRoute } from '../export/route';

let db: Db;
beforeEach(async () => {
  db = await openDb(':memory:');
  setDbForTests(db);
});

const post = (body: unknown, cookie?: string) =>
  new Request('http://x/api', {
    method: 'POST',
    headers: cookie ? { cookie } : {},
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const cookieOf = (res: Response) => (res.headers.get('set-cookie') ?? '').split(';')[0];

describe('login', () => {
  it('signs in with the right password', async () => {
    await createUser(db, { username: 'ann', displayName: 'Ann', password: 'password1', role: 'user', mustChangePassword: false });
    const res = await login(post({ username: 'ann', password: 'password1' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toMatch(/^b-ai-session=/);
    const text = JSON.stringify(await res.json());
    expect(text).not.toMatch(/passwordHash|token/i);
    expect(text).toContain('ann');
  });
  it('401 for a wrong password', async () => {
    await createUser(db, { username: 'bob', displayName: 'Bob', password: 'password1', role: 'user', mustChangePassword: false });
    const res = await login(post({ username: 'bob', password: 'nope-nope' }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Wrong username or password.' });
  });
  it('400 for a non-JSON body', async () => {
    expect((await login(post('not json'))).status).toBe(400);
  });
});

describe('logout', () => {
  it('ends the session', async () => {
    const u = await createUser(db, { username: 'cyrus', displayName: 'Cyrus', password: 'password1', role: 'user', mustChangePassword: false });
    const cookie = `${SESSION_COOKIE}=${await createSession(db, u.id)}`;
    const res = await logout(post({}, cookie));
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0');
    const after = await me(new Request('http://x/api/auth/me', { headers: { cookie } }));
    expect(after.status).toBe(401);
  });
});

describe('chat and export are locked', () => {
  it('401 without a cookie', async () => {
    expect((await chat(post({ messages: [] }))).status).toBe(401);
    expect((await exportRoute(post({}))).status).toBe(401);
  });
  it('403 for a user who must change password', async () => {
    const u = await createUser(db, { username: 'dee', displayName: 'Dee', password: 'password1', role: 'user', mustChangePassword: true });
    const cookie = `${SESSION_COOKIE}=${await createSession(db, u.id)}`;
    for (const route of [chat, exportRoute]) {
      const res = await route(post({}, cookie));
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: 'must_change_password' });
    }
  });
});

describe('password change', () => {
  async function setup(name: string) {
    const u = await createUser(db, { username: name, displayName: name, password: 'startpass1', role: 'user', mustChangePassword: true });
    return `${SESSION_COOKIE}=${await createSession(db, u.id)}`;
  }
  it('rejects a wrong current password', async () => {
    const cookie = await setup('eve');
    const res = await changePassword(post({ current: 'wrong-one', next: 'newpass123' }, cookie));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Your current password is wrong.' });
  });
  it('rejects a short password', async () => {
    const cookie = await setup('fay');
    const res = await changePassword(post({ current: 'startpass1', next: 'short' }, cookie));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Use at least 8 characters.' });
  });
  it('rejects the same password', async () => {
    const cookie = await setup('gus');
    const res = await changePassword(post({ current: 'startpass1', next: 'startpass1' }, cookie));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Choose a password different from your current one.');
  });
  it('changes it, swaps the session', async () => {
    const cookie = await setup('hal');
    const res = await changePassword(post({ current: 'startpass1', next: 'newpass123' }, cookie));
    expect(res.status).toBe(200);
    const fresh = cookieOf(res);
    expect(fresh).toMatch(/^b-ai-session=/);
    const old = await me(new Request('http://x/api/auth/me', { headers: { cookie } }));
    expect(old.status).toBe(401);
    const now = await me(new Request('http://x/api/auth/me', { headers: { cookie: fresh } }));
    expect(now.status).toBe(200);
    expect((await now.json()).user.mustChangePassword).toBe(false);
  });
});
