// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, setDbForTests } from '@/lib/db/connection';
import { createUser } from '@/lib/db/users';
import { createSession, SESSION_COOKIE } from '@/lib/auth/sessions';
import { requireAdmin, requireUser } from '@/lib/auth/guard';

let db: ReturnType<typeof openDb>;
beforeEach(() => {
  db = openDb(':memory:');
  setDbForTests(db);
});

function reqFor(userId?: string) {
  const headers: Record<string, string> = {};
  if (userId) headers.cookie = `${SESSION_COOKIE}=${createSession(db, userId)}`;
  return new Request('http://x/api/y', { headers });
}

describe('guard', () => {
  it('401 without a session', async () => {
    const res = requireUser(reqFor()) as Response;
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Please sign in.' });
  });
  it('returns the user for a valid session', () => {
    const u = createUser(db, { username: 'ann', displayName: 'Ann', password: 'password1', role: 'user', mustChangePassword: false });
    expect(requireUser(reqFor(u.id))).toMatchObject({ id: u.id });
  });
  it('403 must_change_password unless allowed', async () => {
    const u = createUser(db, { username: 'bob', displayName: 'Bob', password: 'password1', role: 'user', mustChangePassword: true });
    const res = requireUser(reqFor(u.id)) as Response;
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'must_change_password' });
    expect(requireUser(reqFor(u.id), { allowMustChange: true })).toMatchObject({ id: u.id });
  });
  it('requireAdmin rejects a regular user, accepts an admin', async () => {
    const u = createUser(db, { username: 'cyrus', displayName: 'Cyrus', password: 'password1', role: 'user', mustChangePassword: false });
    const a = createUser(db, { username: 'root', displayName: 'Root', password: 'password1', role: 'admin', mustChangePassword: false });
    const res = requireAdmin(reqFor(u.id)) as Response;
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Admins only.' });
    expect(requireAdmin(reqFor(a.id))).toMatchObject({ id: a.id });
  });
});
