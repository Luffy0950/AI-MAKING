// @vitest-environment node
import type { Db } from '@/lib/db/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDb } from '@/lib/db/connection';
import { createUser, setDisabled, setPassword, type User } from '@/lib/db/users';
import {
  SESSION_MS, clearedSessionCookie, createSession, deleteSession, getSessionUser, readSessionToken, sessionCookie,
} from './sessions';

let db: Db;
let user: User;
beforeEach(async () => {
  db = await openDb(':memory:');
  user = await createUser(db, { username: 'maria', displayName: 'Maria', password: 'password1', role: 'user' });
});

describe('sessions', () => {
  it('returns the user for a created token and stores only a hash', async () => {
    const token = await createSession(db, user.id);
    expect((await getSessionUser(db, token))?.id).toBe(user.id);
    const row = await db.get('SELECT id FROM sessions') as { id: string };
    expect(row.id).not.toBe(token);
    expect(row.id).toMatch(/^[0-9a-f]{64}$/);
  });

  it('expires and removes the row', async () => {
    const token = await createSession(db, user.id, 1000);
    expect(await getSessionUser(db, token, 1000 + SESSION_MS)).toBeNull();
    expect((await db.get('SELECT COUNT(*) AS n FROM sessions') as { n: number }).n).toBe(0);
  });

  it('is null for missing or unknown tokens', async () => {
    expect(await getSessionUser(db, undefined)).toBeNull();
    expect(await getSessionUser(db, 'nope')).toBeNull();
  });

  it('is null after disabling or password change', async () => {
    const a = await createSession(db, user.id);
    await setDisabled(db, user.id, true);
    expect(await getSessionUser(db, a)).toBeNull();
    await setDisabled(db, user.id, false);
    const b = await createSession(db, user.id);
    await setPassword(db, user.id, 'newpassword', false);
    expect(await getSessionUser(db, b)).toBeNull();
  });

  it('is null for a disabled user even if a session row remains', async () => {
    const t = await createSession(db, user.id);
    await db.run('UPDATE users SET disabled = 1');
    expect(await getSessionUser(db, t)).toBeNull();
  });

  it('deleteSession signs out', async () => {
    const t = await createSession(db, user.id);
    await deleteSession(db, t);
    expect(await getSessionUser(db, t)).toBeNull();
  });

  it('reads the cookie', async () => {
    expect(readSessionToken('a=1; b-ai-session=xyz; c=2')).toBe('xyz');
    expect(readSessionToken(null)).toBeUndefined();
  });

  it('builds cookies', async () => {
    const c = sessionCookie('t');
    expect(c).toContain('b-ai-session=t;');
    expect(c).toContain('HttpOnly');
    expect(c).toContain('SameSite=Lax');
    expect(c).toContain('Max-Age=2592000');
    expect(c).not.toContain('Secure');
    expect(clearedSessionCookie()).toBe('b-ai-session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  });
});
