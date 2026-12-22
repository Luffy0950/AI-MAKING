import { requireUser } from '@/lib/auth/guard';

export async function GET(req: Request) {
  const auth = requireUser(req, { allowMustChange: true });
  if (auth instanceof Response) return auth;
  return Response.json({ user: auth });
}
