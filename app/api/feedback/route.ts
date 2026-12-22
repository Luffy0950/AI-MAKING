import { requireUser } from '@/lib/auth/guard';
import { getDb } from '@/lib/db/connection';
import { listFeedback, setFeedback } from '@/lib/db/feedback';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const chatId = new URL(req.url).searchParams.get('chatId') ?? '';
  return Response.json({ ratings: await listFeedback(await getDb(), auth.id, chatId) });
}

/** Thumbs up/down on one answer. rating null takes the vote back. */
export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const { chatId, messageId, rating } = body ?? {};
  if (
    typeof chatId !== 'string' ||
    typeof messageId !== 'string' ||
    messageId.length > 200 ||
    !(rating === 'up' || rating === 'down' || rating === null)
  ) {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }
  if ((await setFeedback(await getDb(), auth.id, { chatId, messageId, rating })) === 'not_found') {
    return Response.json({ error: 'Chat not found.' }, { status: 404 });
  }
  return Response.json({ ok: true });
}
