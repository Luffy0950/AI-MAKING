// @vitest-environment node
import type { Db } from '@/lib/db/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDb } from '@/lib/db/connection';
import { createUser, setDisabled } from '@/lib/db/users';
import { LoginLimiter, login } from './login';
import { getSessionUser } from './sessions';

const BAD = 'Wrong username or password.';
const BLOCKED = 'Too many wrong tries. Wait 15 minutes and try again.';
let db: Db;
let limiter: LoginLimiter;
let userId: string;
beforeEach(async () => {
  db = await openDb(':memory:');
  limiter = new LoginLimiter();
  userId = (await createUser(db, { username: 'maria', displayName: 'Maria', password: 'password1', role: 'user' })).id;
});

describe('login', () => {
  it('signs in with the right password', async () => {
    const r = await login(db, limiter, 'maria', 'password1');
    expect(r.ok).toBe(true);
    if (r.ok) expect((await getSessionUser(db, r.token))?.id).toBe(userId);
  });

  it('normalizes the username', async () => {
    const r = await login(db, limiter, ' Maria ', 'password1');
    expect(r.ok && r.user.username).toBe('maria');
  });

  it('rejects wrong password and unknown user with the same message', async () => {
    expect(await login(db, limiter, 'maria', 'nope')).toEqual({ ok: false, error: BAD });
    expect(await login(db, limiter, 'ghost', 'password1')).toEqual({ ok: false, error: BAD });
  });

  it('rejects a disabled user with the right password', async () => {
    await setDisabled(db, userId, true);
    expect(await login(db, limiter, 'maria', 'password1')).toEqual({
      ok: false, error: 'This account is turned off. Ask the admin.',
    });
  });

  it('blocks after 5 wrong tries until the window passes', async () => {
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) await login(db, limiter, 'maria', 'bad', t);
    expect(await login(db, limiter, 'maria', 'password1', t)).toEqual({ ok: false, error: BLOCKED });
    expect((await login(db, limiter, 'maria', 'password1', t + 15 * 60_000 + 1)).ok).toBe(true);
  });

  it('resets the count on success', async () => {
    for (let i = 0; i < 3; i++) await login(db, limiter, 'maria', 'bad');
    expect((await login(db, limiter, 'maria', 'password1')).ok).toBe(true);
    for (let i = 0; i < 4; i++) await login(db, limiter, 'maria', 'bad');
    expect((await login(db, limiter, 'maria', 'password1')).ok).toBe(true);
  });
});
