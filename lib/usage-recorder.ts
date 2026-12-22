import type { UsageEntry } from '@/lib/db/usage';

/** Collects what happened during one chat request and writes it to the usage log once. */
export function usageRecorder(opts: { userId: string; write: (e: UsageEntry) => void | Promise<void>; clock?: () => number }) {
  const clock = opts.clock ?? Date.now;
  const started = clock();
  let provider = 'Gemini';
  let written = false;
  const save = (e: Omit<UsageEntry, 'userId' | 'provider' | 'ms'>) => {
    if (written) return;
    written = true;
    const report = (err: unknown) => console.error('[usage]', err); // A failed write must not break the chat.
    try {
      Promise.resolve(opts.write({ userId: opts.userId, provider, ms: clock() - started, ...e })).catch(report);
    } catch (err) {
      report(err);
    }
  };
  return {
    provider: (label: string) => {
      provider = label;
    },
    done: (usage: { inputTokens?: number; outputTokens?: number }) =>
      save({ ok: true, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens }),
    failed: (error: string) => save({ ok: false, error }),
  };
}
