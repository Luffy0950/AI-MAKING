import type { DatabaseSync } from 'node:sqlite';

export const SCHEMA_VERSION = 2;

const V1 = `
CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('admin','user')),
  must_change_password INTEGER NOT NULL DEFAULT 1, disabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE chats (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE messages (chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE, position INTEGER NOT NULL,
  id TEXT NOT NULL, role TEXT NOT NULL, parts TEXT NOT NULL, metadata TEXT, created_at INTEGER NOT NULL,
  PRIMARY KEY (chat_id, position));
CREATE INDEX chats_by_user ON chats(user_id, updated_at);
CREATE INDEX sessions_by_user ON sessions(user_id);
`;

// Version 2: thumbs up/down on answers, and a usage log that holds no message text.
const V2 = `
CREATE TABLE feedback (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE, message_id TEXT NOT NULL,
  rating TEXT NOT NULL CHECK (rating IN ('up','down')), updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, chat_id, message_id));
CREATE TABLE usage_log (id INTEGER PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  at INTEGER NOT NULL, provider TEXT NOT NULL, ok INTEGER NOT NULL, error TEXT, ms INTEGER NOT NULL,
  input_tokens INTEGER, output_tokens INTEGER);
CREATE INDEX usage_by_time ON usage_log(at);
`;

const STEPS = [V1, V2];

export function migrate(db: DatabaseSync): void {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number };
  if (row.user_version >= SCHEMA_VERSION) return;
  db.exec('BEGIN');
  try {
    for (let v = row.user_version; v < SCHEMA_VERSION; v++) db.exec(STEPS[v]);
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
