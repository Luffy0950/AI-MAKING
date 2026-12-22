// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { existsSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from './connection';
import { migrate, SCHEMA_VERSION } from './schema';

const pragma = (db: ReturnType<typeof openDb>, name: string) =>
  Object.values(db.prepare(`PRAGMA ${name}`).get() as Record<string, unknown>)[0];

describe('openDb', () => {
  it('creates the tables and sets the schema version', () => {
    const db = openDb(':memory:');
    const names = (
      db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]
    ).map((r) => r.name);
    for (const t of ['users', 'sessions', 'chats', 'messages', 'feedback', 'usage_log']) expect(names).toContain(t);
    expect(pragma(db, 'user_version')).toBe(2);
    expect(SCHEMA_VERSION).toBe(2);
  });

  it('migrate is idempotent', () => {
    const db = openDb(':memory:');
    expect(() => {
      migrate(db);
      migrate(db);
    }).not.toThrow();
    expect(pragma(db, 'user_version')).toBe(2);
  });

  it('upgrades a version 1 database and keeps its data', () => {
    const db = new DatabaseSync(':memory:');
    db.exec("CREATE TABLE users (id TEXT PRIMARY KEY); PRAGMA user_version = 1;");
    db.exec("INSERT INTO users (id) VALUES ('u1')");
    migrate(db);
    expect(pragma(db as never, 'user_version')).toBe(2);
    expect(db.prepare('SELECT id FROM users').all()).toHaveLength(1);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name='usage_log'").get()).toBeTruthy();
  });

  it('enables foreign keys', () => {
    expect(pragma(openDb(':memory:'), 'foreign_keys')).toBe(1);
  });

  it('waits for a busy database instead of failing', () => {
    expect(pragma(openDb(':memory:'), 'busy_timeout')).toBe(5000);
  });

  it('waits for a busy database instead of failing', () => {
    expect(pragma(openDb(':memory:'), 'busy_timeout')).toBe(5000);
  });

  it('creates a missing folder and uses WAL for files', () => {
    const dir = join(tmpdir(), `b-ai-test-${Math.random().toString(36).slice(2)}`);
    const file = join(dir, 'x.db');
    const db = openDb(file);
    try {
      expect(existsSync(file)).toBe(true);
      expect(String(pragma(db, 'journal_mode')).toLowerCase()).toBe('wal');
    } finally {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
