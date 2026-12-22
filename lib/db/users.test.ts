// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { verifyPassword } from '@/lib/auth/password';
import { openDb } from './connection';
import {
  createUser, findUserForLogin, getUser, listUsers, setDisabled, setPassword, setRole, UserError,
} from './users';

let db: DatabaseSync;
const base = { username: 'maria', displayName: 'Maria', password: 'password1', role: 'user' as const };

beforeEach(() => { db = openDb(':memory:'); });

describe('users', () => {
  it('creates with defaults', () => {
    const u = createUser(db, base);
    expect(u.mustChangePassword).toBe(true);
    expect(u.disabled).toBe(false);
    expect(getUser(db, u.id)).toEqual(u);
    expect(getUser(db, 'nope')).toBeNull();
  });

  it('normalizes usernames', () => {
    const u = createUser(db, { ...base, username: ' Maria ' });
    expect(u.username).toBe('maria');
    expect(findUserForLogin(db, 'MARIA')?.id).toBe(u.id);
    expect(findUserForLogin(db, 'nobody')).toBeNull();
  });

  it('rejects duplicates and bad input', () => {
    createUser(db, base);
    expect(() => createUser(db, { ...base, username: 'MARIA' })).toThrow('That username is already taken.');
    expect(() => createUser(db, { ...base, username: 'ab' })).toThrow('Use 3–32 letters, numbers, dots, dashes or underscores.');
    expect(() => createUser(db, { ...base, username: 'has space' })).toThrow(UserError);
    expect(() => createUser(db, { ...base, username: 'jo', displayName: '  ' })).toThrow(UserError);
    expect(() => createUser(db, { ...base, username: 'carlos', displayName: '  ' })).toThrow('Enter a name.');
  });

  it('lists without password hashes, by display name', () => {
    createUser(db, { ...base, username: 'zed', displayName: 'Zed' });
    createUser(db, { ...base, username: 'amy', displayName: 'Amy' });
    const list = listUsers(db);
    expect(list.map((u) => u.displayName)).toEqual(['Amy', 'Zed']);
    for (const u of list) expect('passwordHash' in u).toBe(false);
  });

  it('sets password, flag and clears sessions', () => {
    const u = createUser(db, base);
    db.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?,?,?,?)').run('s1', u.id, 1, 2);
    setPassword(db, u.id, 'newpassword', false);
    const found = findUserForLogin(db, 'maria')!;
    expect(verifyPassword('newpassword', found.passwordHash)).toBe(true);
    expect(found.mustChangePassword).toBe(false);
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').get(u.id)).toEqual({ n: 0 });
  });

  it('disables (clearing sessions) and changes role', () => {
    const u = createUser(db, base);
    db.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?,?,?,?)').run('s1', u.id, 1, 2);
    setDisabled(db, u.id, true);
    expect(getUser(db, u.id)?.disabled).toBe(true);
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').get(u.id)).toEqual({ n: 0 });
    setDisabled(db, u.id, false);
    expect(getUser(db, u.id)?.disabled).toBe(false);
    setRole(db, u.id, 'admin');
    expect(getUser(db, u.id)?.role).toBe('admin');
  });
});
