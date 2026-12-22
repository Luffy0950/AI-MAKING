import type { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function backupDb(db: DatabaseSync, dir: string, now = new Date()): string {
  mkdirSync(dir, { recursive: true });
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  let path = join(dir, `b-ai-${day}.db`);
  for (let n = 2; existsSync(path); n++) path = join(dir, `b-ai-${day}-${n}.db`);
  db.prepare('VACUUM INTO ?').run(path);
  return path;
}
