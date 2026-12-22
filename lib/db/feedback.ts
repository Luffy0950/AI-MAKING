import type { DatabaseSync } from 'node:sqlite';

export type Rating = 'up' | 'down';

/** Rates one answer. Only the chat's owner can rate it; rating null clears it. */
export function setFeedback(
  db: DatabaseSync,
  userId: string,
  f: { chatId: string; messageId: string; rating: Rating | null },
  now = Date.now(),
): 'saved' | 'not_found' {
  const owns = db.prepare('SELECT 1 FROM chats WHERE id = ? AND user_id = ?').get(f.chatId, userId);
  if (!owns) return 'not_found';
  if (f.rating === null) {
    db.prepare('DELETE FROM feedback WHERE user_id = ? AND chat_id = ? AND message_id = ?').run(userId, f.chatId, f.messageId);
  } else {
    db.prepare(
      `INSERT INTO feedback (user_id, chat_id, message_id, rating, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id, chat_id, message_id) DO UPDATE SET rating = excluded.rating, updated_at = excluded.updated_at`,
    ).run(userId, f.chatId, f.messageId, f.rating, now);
  }
  return 'saved';
}

export function listFeedback(db: DatabaseSync, userId: string, chatId: string): Record<string, Rating> {
  const rows = db
    .prepare('SELECT message_id, rating FROM feedback WHERE user_id = ? AND chat_id = ?')
    .all(userId, chatId) as { message_id: string; rating: Rating }[];
  return Object.fromEntries(rows.map((r) => [r.message_id, r.rating]));
}

/** Totals for the admin page. */
export function feedbackTotals(db: DatabaseSync, since: number): { up: number; down: number } {
  const row = db
    .prepare(
      "SELECT COALESCE(SUM(rating = 'up'), 0) AS up, COALESCE(SUM(rating = 'down'), 0) AS down FROM feedback WHERE updated_at >= ?",
    )
    .get(since) as { up: number; down: number };
  return { up: row.up, down: row.down };
}
