// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { openDb } from '@/lib/db/connection';
import { createUser, setDisabled, setPassword, type User } from '@/lib/db/users';
import {
  SESSION_MS, clearedSessionCookie, createSession, deleteSession, getSessionUser, readSessionToken, sessionCookie,
} from './sessions';

let db: ReturnType<typeof openDb>;
let user: User;
beforeEach(() => {
  db = openDb(':memory:');
  user = createUser(db, { username: 'maria', displayName: 'Maria', password: 'password1', role: 'user' });
});

describe('sessions', () => {
  it('returns the user for a created token and stores only a hash', () => {
    const token = createSession(db, user.id);
    expect(getSessionUser(db, token)?.id).toBe(user.id);
    const row = db.prepare('SELECT id FROM sessions').get() as { id: string };
    expect(row.id).not.toBe(token);
    expect(row.id).toMatch(/^[0-9a-f]{64}$/);
  });

  it('expires and removes the row', () => {
    const token = createSession(db, user.id, 1000);
    expect(getSessionUser(db, token, 1000 + SESSION_MS)).toBeNull();
    expect((db.prepare('SELECT COUNT(*) AS n FROM sessions').get() as { n: number }).n).toBe(0);
  });

  it('is null for missing or unknown tokens', () => {
    expect(getSessionUser(db, undefined)).toBeNull();
    expect(getSessionUser(db, 'nope')).toBeNull();
  });

  it('is null after disabling or password change', () => {
    const a = createSession(db, user.id);
    setDisabled(db, user.id, true);
    expect(getSessionUser(db, a)).toBeNull();
    setDisabled(db, user.id, false);
    const b = createSession(db, user.id);
    setPassword(db, user.id, 'newpassword', false);
    expect(getSessionUser(db, b)).toBeNull();
  });

  it('is null for a disabled user even if a session row remains', () => {
    const t = createSession(db, user.id);
    db.prepare('UPDATE users SET disabled = 1').run();
    expect(getSessionUser(db, t)).toBeNull();
  });

  it('deleteSession signs out', () => {
    const t = createSession(db, user.id);
    deleteSession(db, t);
    expect(getSessionUser(db, t)).toBeNull();
  });

  it('reads the cookie', () => {
    expect(readSessionToken('a=1; b-ai-session=xyz; c=2')).toBe('xyz');
    expect(readSessionToken(null)).toBeUndefined();
  });

  it('builds cookies', () => {
    const c = sessionCookie('t');
    expect(c).toContain('b-ai-session=t;');
    expect(c).toContain('HttpOnly');
    expect(c).toContain('SameSite=Lax');
    expect(c).toContain('Max-Age=2592000');
    expect(c).not.toContain('Secure');
    expect(clearedSessionCookie()).toBe('b-ai-session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  });
});
