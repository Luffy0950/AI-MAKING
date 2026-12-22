import type { DatabaseSync } from 'node:sqlite';
import type { UIMessage } from 'ai';
import { titleFrom, type StoredChat } from '@/lib/chat-store';

export type ChatSummary = { id: string; title: string; updatedAt: number };

export function listChats(db: DatabaseSync, userId: string): ChatSummary[] {
  const rows = db
    .prepare('SELECT id, title, updated_at FROM chats WHERE user_id = ? ORDER BY updated_at DESC, rowid DESC')
    .all(userId) as { id: string; title: string; updated_at: number }[];
  return rows.map((r) => ({ id: r.id, title: r.title, updatedAt: r.updated_at }));
}

export function loadChat(db: DatabaseSync, userId: string, chatId: string): StoredChat | null {
  const chat = db
    .prepare('SELECT id, title, updated_at FROM chats WHERE id = ? AND user_id = ?')
    .get(chatId, userId) as { id: string; title: string; updated_at: number } | undefined;
  if (!chat) return null;
  const rows = db
    .prepare('SELECT id, role, parts, metadata FROM messages WHERE chat_id = ? ORDER BY position')
    .all(chatId) as { id: string; role: UIMessage['role']; parts: string; metadata: string | null }[];
  const messages = rows.map((r) => {
    const m: UIMessage = { id: r.id, role: r.role, parts: JSON.parse(r.parts) };
    if (r.metadata !== null) m.metadata = JSON.parse(r.metadata);
    return m;
  });
  return { id: chat.id, title: chat.title, updatedAt: chat.updated_at, messages };
}

export function saveChat(
  db: DatabaseSync,
  userId: string,
  chat: { id: string; messages: UIMessage[] },
  now = Date.now(),
): 'saved' | 'not_found' {
  db.exec('BEGIN');
  try {
    const owner = db.prepare('SELECT user_id FROM chats WHERE id = ?').get(chat.id) as
      | { user_id: string }
      | undefined;
    if (owner && owner.user_id !== userId) {
      db.exec('ROLLBACK');
      return 'not_found';
    }
    db.prepare(
      `INSERT INTO chats (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, updated_at = excluded.updated_at`,
    ).run(chat.id, userId, titleFrom(chat.messages), now, now);
    db.prepare('DELETE FROM messages WHERE chat_id = ?').run(chat.id);
    const insert = db.prepare(
      'INSERT INTO messages (chat_id, position, id, role, parts, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    chat.messages.forEach((m, i) => {
      insert.run(
        chat.id,
        i,
        m.id,
        m.role,
        JSON.stringify(m.parts),
        m.metadata === undefined ? null : JSON.stringify(m.metadata),
        now,
      );
    });
    db.exec('COMMIT');
    return 'saved';
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function deleteChat(db: DatabaseSync, userId: string, chatId: string): boolean {
  const res = db.prepare('DELETE FROM chats WHERE id = ? AND user_id = ?').run(chatId, userId);
  return Number(res.changes) > 0;
}
