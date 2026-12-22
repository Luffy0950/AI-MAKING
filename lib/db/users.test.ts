// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '@/lib/db/client';
import { verifyPassword } from '@/lib/auth/password';
import { openDb } from './connection';
import {
  createUser, findUserForLogin, getUser, listUsers, setDisabled, setPassword, setRole, UserError,
} from './users';

let db: Db;
const base = { username: 'maria', displayName: 'Maria', password: 'password1', role: 'user' as const };

beforeEach(async () => { db = await openDb(':memory:'); });

describe('users', () => {
  it('creates with defaults', async () => {
    const u = await createUser(db, base);
    expect(u.mustChangePassword).toBe(true);
    expect(u.disabled).toBe(false);
    expect(await getUser(db, u.id)).toEqual(u);
    expect(await getUser(db, 'nope')).toBeNull();
  });

  it('normalizes usernames', async () => {
    const u = await createUser(db, { ...base, username: ' Maria ' });
    expect(u.username).toBe('maria');
    expect((await findUserForLogin(db, 'MARIA'))?.id).toBe(u.id);
    expect(await findUserForLogin(db, 'nobody')).toBeNull();
  });

  it('rejects duplicates and bad input', async () => {
    await createUser(db, base);
    await expect(createUser(db, { ...base, username: 'MARIA' })).rejects.toThrow('That username is already taken.');
    await expect(createUser(db, { ...base, username: 'ab' })).rejects.toThrow('Use 3–32 letters, numbers, dots, dashes or underscores.');
    await expect(createUser(db, { ...base, username: 'has space' })).rejects.toThrow(UserError);
    await expect(createUser(db, { ...base, username: 'jo', displayName: '  ' })).rejects.toThrow(UserError);
    await expect(createUser(db, { ...base, username: 'carlos', displayName: '  ' })).rejects.toThrow('Enter a name.');
  });

  it('lists without password hashes, by display name', async () => {
    await createUser(db, { ...base, username: 'zed', displayName: 'Zed' });
    await createUser(db, { ...base, username: 'amy', displayName: 'Amy' });
    const list = await listUsers(db);
    expect(list.map((u) => u.displayName)).toEqual(['Amy', 'Zed']);
    for (const u of list) expect('passwordHash' in u).toBe(false);
  });

  it('sets password, flag and clears sessions', async () => {
    const u = await createUser(db, base);
    await db.run('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?,?,?,?)', 's1', u.id, 1, 2);
    await setPassword(db, u.id, 'newpassword', false);
    const found = (await findUserForLogin(db, 'maria'))!;
    expect(verifyPassword('newpassword', found.passwordHash)).toBe(true);
    expect(found.mustChangePassword).toBe(false);
    expect(await db.get('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?', u.id)).toEqual({ n: 0 });
  });

  it('disables (clearing sessions) and changes role', async () => {
    const u = await createUser(db, base);
    await db.run('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?,?,?,?)', 's1', u.id, 1, 2);
    await setDisabled(db, u.id, true);
    expect((await getUser(db, u.id))?.disabled).toBe(true);
    expect(await db.get('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?', u.id)).toEqual({ n: 0 });
    await setDisabled(db, u.id, false);
    expect((await getUser(db, u.id))?.disabled).toBe(false);
    await setRole(db, u.id, 'admin');
    expect((await getUser(db, u.id))?.role).toBe('admin');
  });
});
