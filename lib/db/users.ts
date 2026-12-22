import { randomUUID } from 'node:crypto';
import type { Db } from '@/lib/db/client';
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
    mustChangePassword: Number(r.must_change_password) === 1,
    disabled: Number(r.disabled) === 1,
    createdAt: Number(r.created_at),
  };
}

export async function createUser(
  db: Db,
  input: { username: string; displayName: string; password: string; role: Role; mustChangePassword?: boolean },
  now = Date.now(),
): Promise<User> {
  const problem = usernameProblem(input.username);
  if (problem) throw new UserError(problem);
  const displayName = input.displayName.trim();
  if (!displayName) throw new UserError('Enter a name.');
  const username = normalizeUsername(input.username);
  if (await db.get('SELECT 1 FROM users WHERE username = ?', username)) {
    throw new UserError('That username is already taken.');
  }
  const id = randomUUID();
  await db.run(
    `INSERT INTO users (id, username, display_name, password_hash, role, must_change_password, disabled, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    id, username, displayName, hashPassword(input.password), input.role, input.mustChangePassword === false ? 0 : 1, now, now,
  );
  return (await getUser(db, id))!;
}

export async function getUser(db: Db, id: string): Promise<User | null> {
  const row = await db.get<Row>('SELECT * FROM users WHERE id = ?', id);
  return row ? toUser(row) : null;
}

export async function findUserForLogin(db: Db, username: string): Promise<(User & { passwordHash: string }) | null> {
  const row = await db.get<Row>('SELECT * FROM users WHERE username = ?', normalizeUsername(username));
  return row ? { ...toUser(row), passwordHash: row.password_hash } : null;
}

export async function listUsers(db: Db): Promise<User[]> {
  const rows = await db.all<Row>('SELECT * FROM users ORDER BY display_name COLLATE NOCASE, username');
  return rows.map(toUser);
}

export async function setPassword(db: Db, id: string, password: string, mustChangePassword: boolean, now = Date.now()): Promise<void> {
  await db.batch([
    {
      sql: 'UPDATE users SET password_hash = ?, must_change_password = ?, updated_at = ? WHERE id = ?',
      args: [hashPassword(password), mustChangePassword ? 1 : 0, now, id],
    },
    { sql: 'DELETE FROM sessions WHERE user_id = ?', args: [id] },
  ]);
}

export async function setDisabled(db: Db, id: string, disabled: boolean, now = Date.now()): Promise<void> {
  const statements = [{ sql: 'UPDATE users SET disabled = ?, updated_at = ? WHERE id = ?', args: [disabled ? 1 : 0, now, id] }];
  if (disabled) statements.push({ sql: 'DELETE FROM sessions WHERE user_id = ?', args: [id] });
  await db.batch(statements);
}

export async function setRole(db: Db, id: string, role: Role, now = Date.now()): Promise<void> {
  await db.run('UPDATE users SET role = ?, updated_at = ? WHERE id = ?', role, now, id);
}
