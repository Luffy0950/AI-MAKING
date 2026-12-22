import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { migrate } from './schema';

export { migrate, SCHEMA_VERSION } from './schema';

export function openDb(path: string): DatabaseSync {
  const isMemory = path === ':memory:';
  if (!isMemory) mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  if (!isMemory) db.exec('PRAGMA journal_mode=WAL');
  db.exec('PRAGMA busy_timeout=5000');
  db.exec('PRAGMA foreign_keys=ON');
  migrate(db);
  return db;
}

const globalForDb = globalThis as unknown as { __bAiDb?: DatabaseSync | null };

export function getDb(): DatabaseSync {
  if (!globalForDb.__bAiDb) {
    globalForDb.__bAiDb = openDb(process.env.DATABASE_PATH ?? 'data/b-ai.db');
  }
  return globalForDb.__bAiDb;
}

export function setDbForTests(db: DatabaseSync | null): void {
  globalForDb.__bAiDb = db;
}
