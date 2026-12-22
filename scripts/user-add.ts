import { getDb } from '../lib/db/connection';
import { runUserAdd } from '../lib/cli/user-add';

const result = runUserAdd(getDb(), process.argv.slice(2));
(result.ok ? console.log : console.error)(result.message);
process.exitCode = result.ok ? 0 : 1;
