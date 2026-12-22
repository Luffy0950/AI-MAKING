import type { DatabaseSync } from 'node:sqlite';

/** One AI request. Holds no question or answer text. */
export type UsageEntry = {
  userId: string;
  provider: string;
  ok: boolean;
  ms: number;
  error?: string;
  inputTokens?: number;
  outputTokens?: number;
  at?: number;
};

export function logUsage(db: DatabaseSync, e: UsageEntry): void {
  db.prepare(
    'INSERT INTO usage_log (user_id, at, provider, ok, error, ms, input_tokens, output_tokens) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(e.userId, e.at ?? Date.now(), e.provider, e.ok ? 1 : 0, e.error?.slice(0, 300) ?? null, Math.round(e.ms), e.inputTokens ?? null, e.outputTokens ?? null);
}

export type UsageSummary = {
  people: { name: string; requests: number; errors: number; inputTokens: number; outputTokens: number; avgMs: number }[];
  recentErrors: { at: number; name: string; provider: string; error: string }[];
};

export function usageSummary(db: DatabaseSync, since: number): UsageSummary {
  const people = db
    .prepare(
      `SELECT COALESCE(u.display_name, '(deleted account)') AS name, COUNT(*) AS requests, SUM(l.ok = 0) AS errors,
         COALESCE(SUM(l.input_tokens), 0) AS inputTokens, COALESCE(SUM(l.output_tokens), 0) AS outputTokens,
         CAST(ROUND(AVG(l.ms)) AS INTEGER) AS avgMs
       FROM usage_log l LEFT JOIN users u ON u.id = l.user_id
       WHERE l.at >= ? GROUP BY l.user_id ORDER BY requests DESC`,
    )
    .all(since) as UsageSummary['people'];
  const recentErrors = db
    .prepare(
      `SELECT l.at, COALESCE(u.display_name, '(deleted account)') AS name, l.provider, COALESCE(l.error, '') AS error
       FROM usage_log l LEFT JOIN users u ON u.id = l.user_id
       WHERE l.at >= ? AND l.ok = 0 ORDER BY l.at DESC LIMIT 20`,
    )
    .all(since) as UsageSummary['recentErrors'];
  return { people: people.map((p) => ({ ...p })), recentErrors: recentErrors.map((e) => ({ ...e })) };
}
