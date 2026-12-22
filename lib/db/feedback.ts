import type { Db } from '@/lib/db/client';

export type Rating = 'up' | 'down';

/** Rates one answer. Only the chat's owner can rate it; rating null clears it. */
export async function setFeedback(
  db: Db,
  userId: string,
  f: { chatId: string; messageId: string; rating: Rating | null },
  now = Date.now(),
): Promise<'saved' | 'not_found'> {
  const owns = await db.get('SELECT 1 FROM chats WHERE id = ? AND user_id = ?', f.chatId, userId);
  if (!owns) return 'not_found';
  if (f.rating === null) {
    await db.run('DELETE FROM feedback WHERE user_id = ? AND chat_id = ? AND message_id = ?', userId, f.chatId, f.messageId);
  } else {
    await db.run(
      `INSERT INTO feedback (user_id, chat_id, message_id, rating, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id, chat_id, message_id) DO UPDATE SET rating = excluded.rating, updated_at = excluded.updated_at`,
      userId, f.chatId, f.messageId, f.rating, now,
    );
  }
  return 'saved';
}

export async function listFeedback(db: Db, userId: string, chatId: string): Promise<Record<string, Rating>> {
  const rows = await db.all<{ message_id: string; rating: Rating }>(
    'SELECT message_id, rating FROM feedback WHERE user_id = ? AND chat_id = ?',
    userId,
    chatId,
  );
  return Object.fromEntries(rows.map((r) => [r.message_id, r.rating]));
}

/** Totals for the admin page. */
export async function feedbackTotals(db: Db, since: number): Promise<{ up: number; down: number }> {
  const row = await db.get<{ up: number; down: number }>(
    "SELECT COALESCE(SUM(rating = 'up'), 0) AS up, COALESCE(SUM(rating = 'down'), 0) AS down FROM feedback WHERE updated_at >= ?",
    since,
  );
  return { up: Number(row?.up ?? 0), down: Number(row?.down ?? 0) };
}
