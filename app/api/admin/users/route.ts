import { requireAdmin } from '@/lib/auth/guard';
import { generatePassword } from '@/lib/auth/password';
import { getDb } from '@/lib/db/connection';
import { createUser, listUsers, UserError } from '@/lib/db/users';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  return Response.json({ users: await listUsers(await getDb()) });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const { username, displayName, role } = (body ?? {}) as Record<string, unknown>;
  if (
    typeof username !== 'string' ||
    typeof displayName !== 'string' ||
    (role !== 'admin' && role !== 'user')
  ) {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const password = generatePassword();
  try {
    const user = await createUser(await getDb(), { username, displayName, password, role, mustChangePassword: true });
    return Response.json({ user, password }, { status: 201 });
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
