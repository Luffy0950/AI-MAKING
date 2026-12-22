import { getDb } from '@/lib/db/connection';
import { requireUser } from '@/lib/auth/guard';
import { passwordProblem, verifyPassword } from '@/lib/auth/password';
import { createSession, sessionCookie } from '@/lib/auth/sessions';
import { findUserForLogin, getUser, setPassword } from '@/lib/db/users';

export async function POST(req: Request) {
  const auth = await requireUser(req, { allowMustChange: true });
  if (auth instanceof Response) return auth;
  let body: { current?: unknown; next?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }
  if (typeof body?.current !== 'string' || typeof body?.next !== 'string') {
    return Response.json({ error: 'Enter your current and new password.' }, { status: 400 });
  }
  const { current, next } = body;
  const db = await getDb();
  const found = await findUserForLogin(db, auth.username);
  if (!found || !verifyPassword(current, found.passwordHash)) {
    return Response.json({ error: 'Your current password is wrong.' }, { status: 400 });
  }
  const problem = passwordProblem(next);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  if (next === current) {
    return Response.json({ error: 'Choose a password different from your current one.' }, { status: 400 });
  }
  await setPassword(db, auth.id, next, false);
  const token = await createSession(db, auth.id);
  return Response.json({ user: await getUser(db, auth.id) }, { headers: { 'Set-Cookie': sessionCookie(token) } });
}
