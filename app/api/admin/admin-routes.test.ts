// @vitest-environment node
import type { Db } from '@/lib/db/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, setDbForTests } from '@/lib/db/connection';
import { createUser } from '@/lib/db/users';
import { createSession, SESSION_COOKIE } from '@/lib/auth/sessions';
import { login, LoginLimiter } from '@/lib/auth/login';
import { GET as list, POST as create } from './users/route';
import { PATCH as patch } from './users/[id]/route';

let db: Db;
let adminId: string;
let adminCookie: string;
let userCookie: string;
const limiter = () => new LoginLimiter();

beforeEach(async () => {
  db = await openDb(':memory:');
  setDbForTests(db);
  const a = await createUser(db, { username: 'boss', displayName: 'Boss', password: 'password1', role: 'admin', mustChangePassword: false });
  adminId = a.id;
  adminCookie = `${SESSION_COOKIE}=${await createSession(db, a.id)}`;
  const u = await createUser(db, { username: 'ann', displayName: 'Ann', password: 'password1', role: 'user', mustChangePassword: false });
  userCookie = `${SESSION_COOKIE}=${await createSession(db, u.id)}`;
});

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const post = (cookie: string | undefined, body: unknown) =>
  new Request('http://x/api/admin/users', {
    method: 'POST', headers: cookie ? { cookie } : {}, body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const pat = (cookie: string | undefined, body: unknown) =>
  new Request('http://x/api/admin/users/id', {
    method: 'PATCH', headers: cookie ? { cookie } : {}, body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const newMaria = async () => {
  const res = await create(post(adminCookie, { username: 'maria', displayName: 'Maria', role: 'user' }));
  return (await res.json()) as { user: { id: string }; password: string };
};

describe('admin routes', () => {
  it('a regular user gets 403 on all three', async () => {
    expect((await list(new Request('http://x', { headers: { cookie: userCookie } }))).status).toBe(403);
    expect((await create(post(userCookie, { username: 'x1', displayName: 'X', role: 'user' }))).status).toBe(403);
    expect((await patch(pat(userCookie, { action: 'disable' }), ctx(adminId))).status).toBe(403);
  });

  it('lists users without hashes', async () => {
    const res = await list(new Request('http://x', { headers: { cookie: adminCookie } }));
    const text = await res.text();
    expect(JSON.parse(text).users).toHaveLength(2);
    expect(text).not.toContain('passwordHash');
  });

  it('creates an account with a one-time password', async () => {
    const res = await create(post(adminCookie, { username: 'maria', displayName: 'Maria', role: 'user' }));
    expect(res.status).toBe(201);
    const text = await res.text();
    expect(text).not.toContain('passwordHash');
    const { user, password } = JSON.parse(text);
    expect(password).toHaveLength(12);
    expect(user.username).toBe('maria');
    const r = await login(db, limiter(), 'maria', password);
    expect(r.ok && r.user.mustChangePassword).toBe(true);
  });

  it('rejects a duplicate and bad bodies', async () => {
    await newMaria();
    const dup = await create(post(adminCookie, { username: 'maria', displayName: 'M', role: 'user' }));
    expect(dup.status).toBe(400);
    expect(await dup.json()).toEqual({ error: 'That username is already taken.' });
    expect((await create(post(adminCookie, '{bad'))).status).toBe(400);
    expect((await create(post(adminCookie, { username: 5, displayName: 'M', role: 'user' }))).status).toBe(400);
    expect((await create(post(adminCookie, { username: 'zed1', displayName: 'Z', role: 'king' }))).status).toBe(400);
  });

  it('reset gives a new password and ends sessions', async () => {
    const { user, password: old } = await newMaria();
    const cookie = `${SESSION_COOKIE}=${await createSession(db, user.id)}`;
    const res = await patch(pat(adminCookie, { action: 'reset' }), ctx(user.id));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.password).toHaveLength(12);
    expect(JSON.stringify(body)).not.toContain('passwordHash');
    expect((await login(db, limiter(), 'maria', body.password)).ok).toBe(true);
    expect((await login(db, limiter(), 'maria', old)).ok).toBe(false);
    expect((await list(new Request('http://x', { headers: { cookie } }))).status).toBe(401);
  });

  it('refuses to reset your own account', async () => {
    const res = await patch(pat(adminCookie, { action: 'reset' }), ctx(adminId));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'You can’t do that to your own account.' });
    expect((await login(db, limiter(), 'boss', 'password1')).ok).toBe(true);
    expect((await list(new Request('http://x', { headers: { cookie: adminCookie } }))).status).toBe(200);
  });

  it('refuses to reset your own account', async () => {
    const res = await patch(pat(adminCookie, { action: 'reset' }), ctx(adminId));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'You can’t do that to your own account.' });
    expect((await login(db, limiter(), 'boss', 'password1')).ok).toBe(true);
    expect((await list(new Request('http://x', { headers: { cookie: adminCookie } }))).status).toBe(200);
  });

  it('disable, enable and role', async () => {
    const { user, password } = await newMaria();
    const cookie = `${SESSION_COOKIE}=${await createSession(db, user.id)}`;
    const off = await patch(pat(adminCookie, { action: 'disable' }), ctx(user.id));
    expect((await off.json()).user.disabled).toBe(true);
    expect((await list(new Request('http://x', { headers: { cookie } }))).status).toBe(401);
    expect(await login(db, limiter(), 'maria', password)).toEqual({ ok: false, error: 'This account is turned off. Ask the admin.' });
    const on = await patch(pat(adminCookie, { action: 'enable' }), ctx(user.id));
    expect((await on.json()).user.disabled).toBe(false);
    expect((await login(db, limiter(), 'maria', password)).ok).toBe(true);
    const r = await patch(pat(adminCookie, { action: 'role', role: 'admin' }), ctx(user.id));
    expect((await r.json()).user.role).toBe('admin');
  });

  it('admin cannot disable or demote themselves', async () => {
    for (const body of [{ action: 'disable' }, { action: 'role', role: 'user' }]) {
      const res = await patch(pat(adminCookie, body), ctx(adminId));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'You can’t do that to your own account.' });
    }
    const me = await list(new Request('http://x', { headers: { cookie: adminCookie } }));
    expect(me.status).toBe(200);
  });

  it('404 for unknown id, 400 for bad action or role or body', async () => {
    const res = await patch(pat(adminCookie, { action: 'disable' }), ctx('nope'));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Account not found.' });
    const { user } = await newMaria();
    expect((await patch(pat(adminCookie, { action: 'delete' }), ctx(user.id))).status).toBe(400);
    expect((await patch(pat(adminCookie, { action: 'role', role: 'king' }), ctx(user.id))).status).toBe(400);
    expect((await patch(pat(adminCookie, '{bad'), ctx(user.id))).status).toBe(400);
    expect((await patch(pat(adminCookie, { action: 5 }), ctx(user.id))).status).toBe(400);
  });
});
