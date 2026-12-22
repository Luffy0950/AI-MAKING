import type { LanguageModelV4, LanguageModelV4CallOptions, LanguageModelV4Prompt } from '@ai-sdk/provider';

/** How long to skip the primary model after it says its quota is used up. */
export const COOLDOWN_MS = 60_000;

/** Shared across requests so later messages go straight to the backup during the cooldown. */
const sharedState = { until: 0 };

/** True for "free limit reached" (429) and "overloaded" (503) errors, anywhere in the cause chain. */
export function isQuotaError(error: unknown): boolean {
  for (let e: unknown = error, depth = 0; e && depth < 5; depth++) {
    const o = e as { statusCode?: number; message?: string; cause?: unknown };
    if (o.statusCode === 429 || o.statusCode === 503) return true;
    if (typeof o.message === 'string' && /RESOURCE_EXHAUSTED|quota|rate limit|overloaded/i.test(o.message)) return true;
    e = o.cause;
  }
  return false;
}

type FallbackOptions = {
  /** Called once each time the backup answers instead of the primary. */
  onSwitch?: () => void;
  /** Rewrites the prompt for the backup, e.g. PDFs → extracted text. */
  toBackupPrompt?: (prompt: LanguageModelV4Prompt) => Promise<LanguageModelV4Prompt>;
  now?: () => number;
  state?: { until: number };
};

/**
 * A model that calls `primary`, and when it is out of free quota (or overloaded), immediately runs the same
 * step on `backup`. Provider-only tools (like Gemini's Google Search) are dropped for the backup.
 */
export function withFallback(
  primary: LanguageModelV4,
  backup: LanguageModelV4 | undefined,
  { onSwitch, toBackupPrompt, now = Date.now, state = sharedState }: FallbackOptions = {},
): LanguageModelV4 {
  async function forBackup(options: LanguageModelV4CallOptions): Promise<LanguageModelV4CallOptions> {
    onSwitch?.();
    return {
      ...options,
      prompt: toBackupPrompt ? await toBackupPrompt(options.prompt) : options.prompt,
      tools: options.tools?.filter((t) => t.type === 'function'),
    };
  }

  async function run<T>(call: (m: LanguageModelV4, o: LanguageModelV4CallOptions) => PromiseLike<T>, options: LanguageModelV4CallOptions) {
    if (backup && now() < state.until) return call(backup, await forBackup(options));
    try {
      return await call(primary, options);
    } catch (error) {
      if (!backup || !isQuotaError(error)) throw error;
      console.warn(`[models] ${primary.modelId} unavailable (quota/overload); using ${backup.modelId}`);
      state.until = now() + COOLDOWN_MS;
      return call(backup, await forBackup(options));
    }
  }

  return {
    specificationVersion: 'v4',
    provider: primary.provider,
    modelId: primary.modelId,
    supportedUrls: primary.supportedUrls,
    doGenerate: (options) => run((m, o) => m.doGenerate(o), options),
    doStream: (options) => run((m, o) => m.doStream(o), options),
  };
}
