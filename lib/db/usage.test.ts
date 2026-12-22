// @vitest-environment node
import type { Db } from '@/lib/db/client';
import { beforeEach, expect, it } from 'vitest';
import { openDb } from './connection';
import { createUser } from './users';
import { logUsage, usageSummary } from './usage';

let db: Db;
let ann: string;
beforeEach(async () => {
  db = await openDb(':memory:');
  ann = (await createUser(db, { username: 'ann', displayName: 'Ann Cruz', password: 'password1', role: 'user', mustChangePassword: false })).id;
});

it('sums requests, errors and tokens per person since a time', async () => {
  await logUsage(db, { userId: ann, provider: 'Gemini', ok: true, ms: 1200, inputTokens: 100, outputTokens: 50, at: 1000 });
  await logUsage(db, { userId: ann, provider: 'Groq', ok: false, error: 'rate limit', ms: 300, at: 2000 });
  await logUsage(db, { userId: ann, provider: 'Gemini', ok: true, ms: 800, inputTokens: 10, outputTokens: 5, at: 10 });
  const s = await usageSummary(db, 500);
  expect(s.people).toEqual([{ name: 'Ann Cruz', requests: 2, errors: 1, inputTokens: 100, outputTokens: 50, avgMs: 750 }]);
  expect(s.recentErrors).toEqual([{ at: 2000, name: 'Ann Cruz', provider: 'Groq', error: 'rate limit' }]);
});

it('never stores the message text', async () => {
  const cols = (await db.all('PRAGMA table_info(usage_log)') as { name: string }[]).map((c) => c.name);
  expect(cols.some((c) => /text|prompt|content|message/.test(c))).toBe(false);
});
