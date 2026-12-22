import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { hashPassword, normalizeUsername, usernameProblem } from '@/lib/auth/password';

export type Role = 'admin' | 'user';

export type User = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  mustChangePassword: boolean;
  disabled: boolean;
  createdAt: number;
};

export class UserError extends Error {}

type Row = {
  id: string; username: string; display_name: string; password_hash: string; role: Role;
  must_change_password: number; disabled: number; created_at: number;
};

function toUser(r: Row): User {
  return {
    id: r.id,
    username: r.username,
    displayName: r.display_name,
    role: r.role,
    mustChangePassword: r.must_change_password === 1,
    disabled: r.disabled === 1,
    createdAt: r.created_at,
  };
}

export function createUser(
  db: DatabaseSync,
  input: { username: string; displayName: string; password: string; role: Role; mustChangePassword?: boolean },
  now = Date.now(),
): User {
  const problem = usernameProblem(input.username);
  if (problem) throw new UserError(problem);
  const displayName = input.displayName.trim();
  if (!displayName) throw new UserError('Enter a name.');
  const username = normalizeUsername(input.username);
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) {
    throw new UserError('That username is already taken.');
  }
  const id = randomUUID();
  db.prepare(
    `INSERT INTO users (id, username, display_name, password_hash, role, must_change_password, disabled, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
  ).run(id, username, displayName, hashPassword(input.password), input.role, input.mustChangePassword === false ? 0 : 1, now, now);
  return getUser(db, id)!;
}

export function getUser(db: DatabaseSync, id: string): User | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Row | undefined;
  return row ? toUser(row) : null;
}

export function findUserForLogin(db: DatabaseSync, username: string): (User & { passwordHash: string }) | null {
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(normalizeUsername(username)) as Row | undefined;
  return row ? { ...toUser(row), passwordHash: row.password_hash } : null;
}

export function listUsers(db: DatabaseSync): User[] {
  const rows = db.prepare('SELECT * FROM users ORDER BY display_name COLLATE NOCASE, username').all() as Row[];
  return rows.map(toUser);
}

export function setPassword(db: DatabaseSync, id: string, password: string, mustChangePassword: boolean, now = Date.now()): void {
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = ?, updated_at = ? WHERE id = ?')
    .run(hashPassword(password), mustChangePassword ? 1 : 0, now, id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
}

export function setDisabled(db: DatabaseSync, id: string, disabled: boolean, now = Date.now()): void {
  db.prepare('UPDATE users SET disabled = ?, updated_at = ? WHERE id = ?').run(disabled ? 1 : 0, now, id);
  if (disabled) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
}

export function setRole(db: DatabaseSync, id: string, role: Role, now = Date.now()): void {
  db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(role, now, id);
}
