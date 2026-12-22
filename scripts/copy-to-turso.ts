// Copies the local database (data/b-ai.db, or DATABASE_PATH) into the Turso database
// named by TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in .env.local. Safe to run twice:
// rows already in Turso are left alone. Prints counts only, never the data or the token.
import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

import { openDb } from '../lib/db/connection';
import { copyData } from '../lib/db/backup';

async function main() {
  const url = process.env.TURSO_DATABASE_URL;
  const source = process.env.DATABASE_PATH ?? 'data/b-ai.db';

  if (!url || !process.env.TURSO_AUTH_TOKEN) {
    console.error('Put TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in .env.local first.');
    process.exitCode = 1;
  } else if (!existsSync(source)) {
    console.error(`No local database at ${source}.`);
    process.exitCode = 1;
  } else {
    const from = await openDb(source);
    const to = await openDb(url, process.env.TURSO_AUTH_TOKEN);
    try {
      const counts = await copyData(from, to);
      console.log('Copied to Turso (rows read from the local database):');
      for (const [table, n] of Object.entries(counts)) console.log(`  ${table}: ${n}`);
      const check = await to.get<{ n: number }>('SELECT COUNT(*) AS n FROM users');
      console.log(`Turso now has ${check?.n ?? 0} user(s).`);
    } catch (e) {
      console.error(`Copy failed: ${e instanceof Error ? e.message : String(e)}`);
      process.exitCode = 1;
    } finally {
      from.close();
      to.close();
    }
  }
}

void main();
