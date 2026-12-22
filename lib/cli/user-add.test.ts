// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { openDb } from '@/lib/db/connection';
import { LoginLimiter, login } from '@/lib/auth/login';
import { parseUserAddArgs, runUserAdd } from './user-add';

const USAGE = 'Usage: npm run user:add -- [--admin] <username> "<Display Name>"';

describe('parseUserAddArgs', () => {
  it('parses an admin', () => {
    expect(parseUserAddArgs(['--admin', 'troy', 'Troy A'])).toEqual({ username: 'troy', displayName: 'Troy A', role: 'admin' });
  });
  it('parses a normal user', () => {
    expect(parseUserAddArgs(['maria', 'Maria S'])).toEqual({ username: 'maria', displayName: 'Maria S', role: 'user' });
  });
  it('returns the usage text when parts are missing', () => {
    expect(parseUserAddArgs([])).toEqual({ error: USAGE });
    expect(parseUserAddArgs(['maria'])).toEqual({ error: USAGE });
    expect(parseUserAddArgs(['--admin', 'troy'])).toEqual({ error: USAGE });
  });
});

describe('runUserAdd', () => {
  it('creates an admin whose printed password signs in', () => {
    const db = openDb(':memory:');
    const r = runUserAdd(db, ['--admin', 'troy', 'Troy A']);
    expect(r.ok).toBe(true);
    expect(r.message).toContain('troy');
    expect(r.message).toMatch(/change/i);
    const password = r.message.match(/[A-Za-z2-9]{12}/g)?.find((p) => login(db, new LoginLimiter(), 'troy', p).ok);
    expect(password).toBeTruthy();
    const res = login(db, new LoginLimiter(), 'troy', password!);
    expect(res.ok && res.user.role).toBe('admin');
    expect(res.ok && res.user.mustChangePassword).toBe(true);
  });
  it('reports a duplicate username', () => {
    const db = openDb(':memory:');
    runUserAdd(db, ['troy', 'Troy A']);
    expect(runUserAdd(db, ['troy', 'Other'])).toEqual({ ok: false, message: 'That username is already taken.' });
  });
  it('reports bad arguments', () => {
    expect(runUserAdd(openDb(':memory:'), [])).toEqual({ ok: false, message: USAGE });
  });
});
