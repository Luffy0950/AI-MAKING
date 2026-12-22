import { getDb } from '@/lib/db/connection';
import { LoginLimiter, login } from '@/lib/auth/login';
import { sessionCookie } from '@/lib/auth/sessions';

const limiter = new LoginLimiter();

export async function POST(req: Request) {
  let body: { username?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }
  if (typeof body?.username !== 'string' || typeof body?.password !== 'string') {
    return Response.json({ error: 'Enter your username and password.' }, { status: 400 });
  }
  const result = await login(await getDb(), limiter, body.username, body.password);
  if (!result.ok) return Response.json({ error: result.error }, { status: 401 });
  return Response.json({ user: result.user }, { headers: { 'Set-Cookie': sessionCookie(result.token) } });
}
