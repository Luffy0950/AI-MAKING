// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from './connection';
import { createUser } from './users';
import { backupDb } from './backup';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'b-ai-backup-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('backupDb', () => {
  it('writes a dated copy that opens and holds the users', () => {
    const db = openDb(':memory:');
    createUser(db, { username: 'maria', displayName: 'Maria', password: 'password123', role: 'user' });
    const target = join(dir, 'nested', 'backups');
    const path = backupDb(db, target, new Date(2026, 11, 22));
    expect(path.replace(/\\/g, '/')).toMatch(/backups\/b-ai-2026-12-22\.db$/);
    expect(existsSync(path)).toBe(true);
    const copy = openDb(path);
    expect((copy.prepare('SELECT username FROM users').all() as { username: string }[]).map((r) => r.username)).toEqual(['maria']);
    copy.close();
  });
  it('adds -2, -3 for more backups on the same day', () => {
    const db = openDb(':memory:');
    const d = new Date(2026, 11, 22);
    backupDb(db, dir, d);
    expect(backupDb(db, dir, d)).toMatch(/b-ai-2026-12-22-2\.db$/);
    expect(backupDb(db, dir, d)).toMatch(/b-ai-2026-12-22-3\.db$/);
  });
});
