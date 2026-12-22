import { requireAdmin } from '@/lib/auth/guard';
import { generatePassword } from '@/lib/auth/password';
import { getDb } from '@/lib/db/connection';
import { getUser, setDisabled, setPassword, setRole } from '@/lib/db/users';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const { action, role } = (body ?? {}) as Record<string, unknown>;
  if (action !== 'reset' && action !== 'disable' && action !== 'enable' && action !== 'role') {
    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  }
  if (action === 'role' && role !== 'admin' && role !== 'user') {
    return Response.json({ error: 'Invalid role.' }, { status: 400 });
  }
  if (id === auth.id && (action === 'disable' || action === 'role' || action === 'reset')) {
    return Response.json({ error: 'You can’t do that to your own account.' }, { status: 400 });
  }
  const db = await getDb();
  if (!(await getUser(db, id))) return Response.json({ error: 'Account not found.' }, { status: 404 });
  if (action === 'reset') {
    const password = generatePassword();
    await setPassword(db, id, password, true);
    return Response.json({ user: await getUser(db, id), password });
  }
  if (action === 'role') await setRole(db, id, role as 'admin' | 'user');
  else await setDisabled(db, id, action === 'disable');
  return Response.json({ user: await getUser(db, id) });
}
