// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from './connection';
import { createUser } from './users';
import { backupDb, copyData } from './backup';
import { saveChat } from './chats';
import { setFeedback } from './feedback';
import { logUsage } from './usage';

/** Windows frees a closed database file a moment late; temp files that stay locked are left for the OS to clean. */
function removeLater(path: string) {
  try {
    rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  } catch {
    // ignore
  }
}

let dir: string;
beforeEach(async () => { dir = mkdtempSync(join(tmpdir(), 'b-ai-backup-')); });
afterEach(async () => { removeLater(dir); });

describe('backupDb', () => {
  it('writes a dated copy that opens and holds the users', async () => {
    const db = await openDb(':memory:');
    await createUser(db, { username: 'maria', displayName: 'Maria', password: 'password123', role: 'user' });
    const target = join(dir, 'nested', 'backups');
    const path = await backupDb(db, target, new Date(2026, 11, 22));
    expect(path.replace(/\\/g, '/')).toMatch(/backups\/b-ai-2026-12-22\.db$/);
    expect(existsSync(path)).toBe(true);
    const copy = await openDb(path);
    expect((await copy.all('SELECT username FROM users') as { username: string }[]).map((r) => r.username)).toEqual(['maria']);
    copy.close();
  });
  it('adds -2, -3 for more backups on the same day', async () => {
    const db = await openDb(':memory:');
    const d = new Date(2026, 11, 22);
    await backupDb(db, dir, d);
    expect(await backupDb(db, dir, d)).toMatch(/b-ai-2026-12-22-2\.db$/);
    expect(await backupDb(db, dir, d)).toMatch(/b-ai-2026-12-22-3\.db$/);
  });
});

describe('copyData', () => {
  it('copies every table and is safe to run twice', async () => {
    const from = await openDb(':memory:');
    const u = await createUser(from, { username: 'maria', displayName: 'Maria', password: 'password123', role: 'user' });
    await saveChat(from, u.id, { id: 'c1', messages: [{ id: 'a1', role: 'assistant', parts: [{ type: 'text', text: 'hi' }] }] });
    await setFeedback(from, u.id, { chatId: 'c1', messageId: 'a1', rating: 'up' });
    await logUsage(from, { userId: u.id, provider: 'Gemini', ok: true, ms: 10 });
    const to = await openDb(':memory:');
    const counts = await copyData(from, to);
    expect(counts).toEqual({ users: 1, sessions: 0, chats: 1, messages: 1, feedback: 1, usage_log: 1 });
    await copyData(from, to);
    for (const t of ['users', 'chats', 'messages', 'feedback', 'usage_log']) {
      expect(await to.get(`SELECT COUNT(*) AS n FROM ${t}`)).toEqual({ n: 1 });
    }
    expect(await to.get('SELECT password_hash FROM users')).toEqual(await from.get('SELECT password_hash FROM users'));
  });
});
