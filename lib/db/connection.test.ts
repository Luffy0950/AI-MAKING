// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Db } from './client';
import { databaseTarget, openDb } from './connection';
import { migrate, schemaVersion, SCHEMA_VERSION } from './schema';

/** Windows frees a closed database file a moment late; temp files that stay locked are left for the OS to clean. */
function removeLater(path: string) {
  try {
    rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  } catch {
    // ignore
  }
}

const pragma = async (db: Db, name: string) =>
  Object.values((await db.get<Record<string, unknown>>(`PRAGMA ${name}`)) ?? {})[0];

const tempFile = () => join(tmpdir(), `b-ai-test-${Math.random().toString(36).slice(2)}`, 'x.db');

describe('openDb', () => {
  it('creates the tables and records the schema version', async () => {
    const db = await openDb(':memory:');
    const names = (await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table'")).map((r) => r.name);
    for (const t of ['users', 'sessions', 'chats', 'messages', 'feedback', 'usage_log']) expect(names).toContain(t);
    expect(await schemaVersion(db)).toBe(2);
    expect(SCHEMA_VERSION).toBe(2);
  });

  it('migrate is idempotent', async () => {
    const db = await openDb(':memory:');
    await migrate(db);
    await migrate(db);
    expect(await schemaVersion(db)).toBe(2);
  });

  it('upgrades a version 1 database made by the old code and keeps its data', async () => {
    const file = tempFile();
    try {
      mkdirSync(join(file, '..'), { recursive: true });
      const legacy = new DatabaseSync(file);
      legacy.exec("CREATE TABLE users (id TEXT PRIMARY KEY); PRAGMA user_version = 1; INSERT INTO users (id) VALUES ('u1')");
      legacy.close();
      const db = await openDb(file);
      expect(await schemaVersion(db)).toBe(2);
      expect(await db.all('SELECT id FROM users')).toHaveLength(1);
      expect(await db.get("SELECT name FROM sqlite_master WHERE name='usage_log'")).toBeTruthy();
      db.close();
    } finally {
      removeLater(join(file, '..'));
    }
  });

  it('enables foreign keys and waits for a busy database', async () => {
    const db = await openDb(':memory:');
    expect(await pragma(db, 'foreign_keys')).toBe(1);
    expect(await pragma(db, 'busy_timeout')).toBe(5000);
  });

  it('creates a missing folder and uses WAL for files', async () => {
    const file = tempFile();
    const db = await openDb(file);
    try {
      expect(existsSync(file)).toBe(true);
      expect(String(await pragma(db, 'journal_mode')).toLowerCase()).toBe('wal');
    } finally {
      db.close();
      removeLater(join(file, '..'));
    }
  });
});

describe('databaseTarget', () => {
  it('uses Turso when its URL is set', () => {
    expect(databaseTarget({ TURSO_DATABASE_URL: 'libsql://x.turso.io', TURSO_AUTH_TOKEN: 't' } as unknown as NodeJS.ProcessEnv)).toEqual({
      target: 'libsql://x.turso.io',
      authToken: 't',
    });
  });

  it('falls back to the local file', () => {
    expect(databaseTarget({} as unknown as NodeJS.ProcessEnv)).toEqual({ target: 'data/b-ai.db' });
    expect(databaseTarget({ DATABASE_PATH: 'x.db' } as unknown as NodeJS.ProcessEnv)).toEqual({ target: 'x.db' });
  });

  it('explains what is missing on Vercel instead of writing to a read-only disk', () => {
    expect(() => databaseTarget({ VERCEL: '1' } as unknown as NodeJS.ProcessEnv)).toThrow(/Turso/);
  });
});
