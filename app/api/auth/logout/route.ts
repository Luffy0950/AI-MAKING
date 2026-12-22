import { getDb } from '@/lib/db/connection';
import { clearedSessionCookie, deleteSession, readSessionToken } from '@/lib/auth/sessions';

export async function POST(req: Request) {
  const token = readSessionToken(req.headers.get('cookie'));
  if (token) await deleteSession(await getDb(), token);
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': clearedSessionCookie() } });
}
