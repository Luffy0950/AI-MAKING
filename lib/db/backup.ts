import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Db, Statement, Value } from './client';
import { openDb } from './connection';
import { TABLES } from './schema';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export type CopyCounts = Record<(typeof TABLES)[number], number>;

/**
 * Copies every row from one database into another that already has the tables.
 * Rows that are already there (same key) are skipped, so running it twice is safe.
 */
export async function copyData(from: Db, to: Db, batchSize = 50): Promise<CopyCounts> {
  const counts = {} as CopyCounts;
  for (const table of TABLES) {
    const rows = await from.all<Record<string, unknown>>(`SELECT * FROM ${table}`);
    counts[table] = rows.length;
    for (let i = 0; i < rows.length; i += batchSize) {
      const statements: Statement[] = rows.slice(i, i + batchSize).map((row) => {
        const cols = Object.keys(row);
        return {
          sql: `INSERT OR IGNORE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          args: cols.map((c) => row[c] as Value),
        };
      });
      await to.batch(statements);
    }
  }
  return counts;
}

/** Writes a dated copy of the database (local file or Turso) into dir and returns its path. */
export async function backupDb(db: Db, dir: string, now = new Date()): Promise<string> {
  mkdirSync(dir, { recursive: true });
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  let path = join(dir, `b-ai-${day}.db`);
  for (let n = 2; existsSync(path); n++) path = join(dir, `b-ai-${day}-${n}.db`);
  const copy = await openDb(path);
  try {
    await copyData(db, copy);
  } finally {
    copy.close();
  }
  return path;
}
