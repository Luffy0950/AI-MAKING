import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { connect, type Db } from './client';
import { migrate } from './schema';

export { migrate, SCHEMA_VERSION } from './schema';
export type { Db } from './client';

/** Opens a database and brings its tables up to date. `target` is ':memory:', a file path, or a Turso URL. */
export async function openDb(target: string, authToken?: string): Promise<Db> {
  let url = target;
  if (target !== ':memory:' && !/^(libsql|https?|wss?|file):/.test(target)) {
    mkdirSync(dirname(resolve(target)), { recursive: true });
    url = `file:${resolve(target).replace(/\\/g, '/')}`;
  }
  const db = connect(url, authToken);
  if (db.local) await db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON');
  if (db.local && url !== ':memory:') await db.exec('PRAGMA journal_mode = WAL');
  await migrate(db);
  return db;
}

/** Turso when TURSO_DATABASE_URL is set (Vercel), otherwise the file in DATABASE_PATH or data/b-ai.db. */
export function databaseTarget(env: NodeJS.ProcessEnv = process.env): { target: string; authToken?: string } {
  if (env.TURSO_DATABASE_URL) return { target: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN };
  if (env.VERCEL) {
    throw new Error('No database: connect a Turso database to this Vercel project (TURSO_DATABASE_URL and TURSO_AUTH_TOKEN).');
  }
  return { target: env.DATABASE_PATH ?? 'data/b-ai.db' };
}

const globalForDb = globalThis as unknown as { __bAiDb?: Promise<Db> | null };

export function getDb(): Promise<Db> {
  if (!globalForDb.__bAiDb) {
    const { target, authToken } = databaseTarget();
    globalForDb.__bAiDb = openDb(target, authToken).catch((err) => {
      globalForDb.__bAiDb = null; // try again on the next request
      throw err;
    });
  }
  return globalForDb.__bAiDb;
}

export function setDbForTests(db: Db | null): void {
  globalForDb.__bAiDb = db ? Promise.resolve(db) : null;
}
