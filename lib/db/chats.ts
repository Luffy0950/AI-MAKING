import type { UIMessage } from 'ai';
import { titleFrom, type StoredChat } from '@/lib/chat-store';
import type { Db } from '@/lib/db/client';

export type ChatSummary = { id: string; title: string; updatedAt: number };

export async function listChats(db: Db, userId: string): Promise<ChatSummary[]> {
  const rows = await db.all<{ id: string; title: string; updated_at: number }>(
    'SELECT id, title, updated_at FROM chats WHERE user_id = ? ORDER BY updated_at DESC, rowid DESC',
    userId,
  );
  return rows.map((r) => ({ id: r.id, title: r.title, updatedAt: Number(r.updated_at) }));
}

export async function loadChat(db: Db, userId: string, chatId: string): Promise<StoredChat | null> {
  const chat = await db.get<{ id: string; title: string; updated_at: number }>(
    'SELECT id, title, updated_at FROM chats WHERE id = ? AND user_id = ?',
    chatId,
    userId,
  );
  if (!chat) return null;
  const rows = await db.all<{ id: string; role: UIMessage['role']; parts: string; metadata: string | null }>(
    'SELECT id, role, parts, metadata FROM messages WHERE chat_id = ? ORDER BY position',
    chatId,
  );
  const messages = rows.map((r) => {
    const m: UIMessage = { id: r.id, role: r.role, parts: JSON.parse(r.parts) };
    if (r.metadata !== null) m.metadata = JSON.parse(r.metadata);
    return m;
  });
  return { id: chat.id, title: chat.title, updatedAt: Number(chat.updated_at), messages };
}

export async function saveChat(
  db: Db,
  userId: string,
  chat: { id: string; messages: UIMessage[] },
  now = Date.now(),
): Promise<'saved' | 'not_found'> {
  const owner = await db.get<{ user_id: string }>('SELECT user_id FROM chats WHERE id = ?', chat.id);
  if (owner && owner.user_id !== userId) return 'not_found';
  await db.batch([
    {
      // The WHERE clause keeps a chat from changing owner if another account saves the same id at the same moment.
      sql: `INSERT INTO chats (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, updated_at = excluded.updated_at WHERE chats.user_id = excluded.user_id`,
      args: [chat.id, userId, titleFrom(chat.messages), now, now],
    },
    { sql: 'DELETE FROM messages WHERE chat_id = ? AND EXISTS (SELECT 1 FROM chats WHERE id = ? AND user_id = ?)', args: [chat.id, chat.id, userId] },
    ...chat.messages.map((m, i) => ({
      sql: `INSERT INTO messages (chat_id, position, id, role, parts, metadata, created_at)
       SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM chats WHERE id = ? AND user_id = ?)`,
      args: [
        chat.id, i, m.id, m.role, JSON.stringify(m.parts),
        m.metadata === undefined ? null : JSON.stringify(m.metadata), now, chat.id, userId,
      ],
    })),
  ]);
  return 'saved';
}

export async function deleteChat(db: Db, userId: string, chatId: string): Promise<boolean> {
  const owned = await db.get('SELECT 1 FROM chats WHERE id = ? AND user_id = ?', chatId, userId);
  if (!owned) return false;
  // Deletes the children by hand too, so nothing is left behind where foreign keys are not enforced.
  await db.batch([
    { sql: 'DELETE FROM feedback WHERE chat_id = ? AND EXISTS (SELECT 1 FROM chats WHERE id = ? AND user_id = ?)', args: [chatId, chatId, userId] },
    { sql: 'DELETE FROM messages WHERE chat_id = ? AND EXISTS (SELECT 1 FROM chats WHERE id = ? AND user_id = ?)', args: [chatId, chatId, userId] },
    { sql: 'DELETE FROM chats WHERE id = ? AND user_id = ?', args: [chatId, userId] },
  ]);
  return true;
}
