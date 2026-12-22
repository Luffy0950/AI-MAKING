import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

import { getDb } from '../lib/db/connection';
import { runUserAdd } from '../lib/cli/user-add';

async function main() {
  const result = await runUserAdd(await getDb(), process.argv.slice(2));
  (result.ok ? console.log : console.error)(result.message);
  process.exitCode = result.ok ? 0 : 1;
}

void main();
