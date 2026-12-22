import type { UsageEntry } from '@/lib/db/usage';

/** Collects what happened during one chat request and writes it to the usage log once. */
export function usageRecorder(opts: { userId: string; write: (e: UsageEntry) => void; clock?: () => number }) {
  const clock = opts.clock ?? Date.now;
  const started = clock();
  let provider = 'Gemini';
  let written = false;
  const save = (e: Omit<UsageEntry, 'userId' | 'provider' | 'ms'>) => {
    if (written) return;
    written = true;
    try {
      opts.write({ userId: opts.userId, provider, ms: clock() - started, ...e });
    } catch (err) {
      console.error('[usage]', err); // A full disk must not break the chat.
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
