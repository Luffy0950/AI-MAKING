import { getDb } from '../lib/db/connection';
import { backupDb } from '../lib/db/backup';

try {
  console.log(`Backup written to ${backupDb(getDb(), 'backups')}`);
} catch (e) {
  console.error(`Backup failed: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
}
