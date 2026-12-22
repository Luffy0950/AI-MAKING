import { connection } from 'next/server';
import { getDb } from '@/lib/db/connection';
import type { User } from '@/lib/db/users';
import { getSessionUser, readSessionToken } from './sessions';

export async function requireUser(req: Request, opts: { allowMustChange?: boolean } = {}): Promise<User | Response> {
  await connection(); // Per person: never run at build time, where there is no database to read.
  const user = await getSessionUser(await getDb(), readSessionToken(req.headers.get('cookie')));
  if (!user) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  if (user.mustChangePassword && !opts.allowMustChange) {
    return Response.json({ error: 'must_change_password' }, { status: 403 });
  }
  return user;
}

export async function requireAdmin(req: Request): Promise<User | Response> {
  const user = await requireUser(req);
  if (user instanceof Response) return user;
  if (user.role !== 'admin') return Response.json({ error: 'Admins only.' }, { status: 403 });
  return user;
}
