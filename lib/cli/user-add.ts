import type { Db } from '@/lib/db/client';
import { createUser, UserError, type Role } from '@/lib/db/users';
import { generatePassword } from '@/lib/auth/password';

const USAGE = 'Usage: npm run user:add -- [--admin] <username> "<Display Name>"';

export function parseUserAddArgs(
  argv: string[],
): { username: string; displayName: string; role: Role } | { error: string } {
  const admin = argv.includes('--admin');
  const rest = argv.filter((a) => a !== '--admin');
  if (rest.length !== 2 || !rest[0].trim() || !rest[1].trim()) return { error: USAGE };
  return { username: rest[0], displayName: rest[1], role: admin ? 'admin' : 'user' };
}

export async function runUserAdd(
  db: Db,
  argv: string[],
): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const parsed = parseUserAddArgs(argv);
  if ('error' in parsed) return { ok: false, message: parsed.error };
  const password = generatePassword();
  try {
    const user = await createUser(db, { ...parsed, password, role: parsed.role });
    return {
      ok: true,
      message:
        `Created ${user.role} "${user.username}" (${user.displayName}).\n` +
        `Starting password (shown only once): ${password}\n` +
        'They must change it at first sign-in.',
    };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, message: e.message };
    throw e;
  }
}
