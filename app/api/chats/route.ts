import { requireUser } from '@/lib/auth/guard';
import { getDb } from '@/lib/db/connection';
import { listChats } from '@/lib/db/chats';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  return Response.json({ chats: await listChats(await getDb(), auth.id) });
}
