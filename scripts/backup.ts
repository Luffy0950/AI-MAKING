import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

import { getDb } from '../lib/db/connection';
import { backupDb } from '../lib/db/backup';

async function main() {
  try {
    console.log(`Backup written to ${await backupDb(await getDb(), 'backups')}`);
  } catch (e) {
    console.error(`Backup failed: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  }
}

void main();
