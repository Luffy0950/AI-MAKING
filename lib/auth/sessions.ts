import { createHash, randomBytes } from 'node:crypto';
import type { Db } from '@/lib/db/client';
import { getUser, type User } from '@/lib/db/users';

export const SESSION_COOKIE = 'b-ai-session';
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(db: Db, userId: string, now = Date.now()): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.run('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', hashToken(token), userId, now, now + SESSION_MS);
  return token;
}

export async function getSessionUser(db: Db, token: string | undefined, now = Date.now()): Promise<User | null> {
  if (!token) return null;
  const id = hashToken(token);
  const row = await db.get<{ user_id: string; expires_at: number }>('SELECT user_id, expires_at FROM sessions WHERE id = ?', id);
  if (!row) return null;
  if (Number(row.expires_at) <= now) {
    await db.run('DELETE FROM sessions WHERE id = ?', id);
    return null;
  }
  const user = await getUser(db, row.user_id);
  return user && !user.disabled ? user : null;
}

export async function deleteSession(db: Db, token: string): Promise<void> {
  await db.run('DELETE FROM sessions WHERE id = ?', hashToken(token));
}

export function readSessionToken(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0 && part.slice(0, eq).trim() === SESSION_COOKIE) return part.slice(eq + 1).trim() || undefined;
  }
  return undefined;
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MS / 1000}`;
}

export function clearedSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
