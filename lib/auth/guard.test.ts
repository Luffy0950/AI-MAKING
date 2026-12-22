// @vitest-environment node
import type { Db } from '@/lib/db/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, setDbForTests } from '@/lib/db/connection';
import { createUser } from '@/lib/db/users';
import { createSession, SESSION_COOKIE } from '@/lib/auth/sessions';
import { requireAdmin, requireUser } from '@/lib/auth/guard';

let db: Db;
beforeEach(async () => {
  db = await openDb(':memory:');
  setDbForTests(db);
});

async function reqFor(userId?: string) {
  const headers: Record<string, string> = {};
  if (userId) headers.cookie = `${SESSION_COOKIE}=${await createSession(db, userId)}`;
  return new Request('http://x/api/y', { headers });
}

describe('guard', () => {
  it('401 without a session', async () => {
    const res = await requireUser(await reqFor()) as Response;
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Please sign in.' });
  });
  it('returns the user for a valid session', async () => {
    const u = await createUser(db, { username: 'ann', displayName: 'Ann', password: 'password1', role: 'user', mustChangePassword: false });
    expect(await requireUser(await reqFor(u.id))).toMatchObject({ id: u.id });
  });
  it('403 must_change_password unless allowed', async () => {
    const u = await createUser(db, { username: 'bob', displayName: 'Bob', password: 'password1', role: 'user', mustChangePassword: true });
    const res = await requireUser(await reqFor(u.id)) as Response;
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'must_change_password' });
    expect(await requireUser(await reqFor(u.id), { allowMustChange: true })).toMatchObject({ id: u.id });
  });
  it('requireAdmin rejects a regular user, accepts an admin', async () => {
    const u = await createUser(db, { username: 'cyrus', displayName: 'Cyrus', password: 'password1', role: 'user', mustChangePassword: false });
    const a = await createUser(db, { username: 'root', displayName: 'Root', password: 'password1', role: 'admin', mustChangePassword: false });
    const res = await requireAdmin(await reqFor(u.id)) as Response;
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Admins only.' });
    expect(await requireAdmin(await reqFor(a.id))).toMatchObject({ id: a.id });
  });
});
