import type { Db } from '@/lib/db/client';
import { normalizeUsername, hashPassword, verifyPassword } from '@/lib/auth/password';
import { findUserForLogin, type User } from '@/lib/db/users';
import { createSession } from './sessions';

export class LoginLimiter {
  private fails = new Map<string, number[]>();

  constructor(private max = 5, private windowMs = 15 * 60_000) {}

  private recent(key: string, now: number): number[] {
    const list = (this.fails.get(key) ?? []).filter((t) => now - t <= this.windowMs);
    if (list.length) this.fails.set(key, list);
    else this.fails.delete(key);
    return list;
  }

  isBlocked(username: string, now = Date.now()): boolean {
    return this.recent(normalizeUsername(username), now).length >= this.max;
  }

  fail(username: string, now = Date.now()): void {
    const key = normalizeUsername(username);
    this.fails.set(key, [...this.recent(key, now), now]);
  }

  reset(username: string): void {
    this.fails.delete(normalizeUsername(username));
  }
}

let dummyHash: string | undefined;

export type LoginResult = { ok: true; token: string; user: User } | { ok: false; error: string };

export async function login(
  db: Db,
  limiter: LoginLimiter,
  username: string,
  password: string,
  now = Date.now(),
): Promise<LoginResult> {
  if (limiter.isBlocked(username, now)) {
    return { ok: false, error: 'Too many wrong tries. Wait 15 minutes and try again.' };
  }
  const found = await findUserForLogin(db, username);
  if (!found) {
    dummyHash ??= hashPassword('dummy-password-for-timing');
    verifyPassword(password, dummyHash);
    limiter.fail(username, now);
    return { ok: false, error: 'Wrong username or password.' };
  }
  if (!verifyPassword(password, found.passwordHash)) {
    limiter.fail(username, now);
    return { ok: false, error: 'Wrong username or password.' };
  }
  if (found.disabled) return { ok: false, error: 'This account is turned off. Ask the admin.' };
  limiter.reset(username);
  const user: User = {
    id: found.id, username: found.username, displayName: found.displayName, role: found.role,
    mustChangePassword: found.mustChangePassword, disabled: found.disabled, createdAt: found.createdAt,
  };
  return { ok: true, token: await createSession(db, user.id, now), user };
}
