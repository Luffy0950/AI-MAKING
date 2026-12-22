import type { LanguageModelV4, LanguageModelV4CallOptions, LanguageModelV4Prompt } from '@ai-sdk/provider';

/** How long to skip the primary model after it says its quota is used up. */
export const COOLDOWN_MS = 60_000;

/** Cooldown end time per model, shared across requests so later messages skip a model that is out of quota. */
const sharedState = new Map<string, number>();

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

export type Backup = { label: string; model: LanguageModelV4 };

type FallbackOptions = {
  /** Called with the backup's label each time a backup answers instead of the primary. */
  onSwitch?: (label: string) => void;
  /** Rewrites the prompt for backups, e.g. PDFs → extracted text. Runs once per step. */
  toBackupPrompt?: (prompt: LanguageModelV4Prompt) => Promise<LanguageModelV4Prompt>;
  now?: () => number;
  state?: Map<string, number>;
};

const keyOf = (m: LanguageModelV4) => `${m.provider}:${m.modelId}`;

/**
 * A model that calls `primary`; when it is out of free quota (or overloaded), the same step runs on each
 * backup in order until one works. A backup that fails for any reason is skipped; a model that reports a
 * quota error is skipped for COOLDOWN_MS. Provider-only tools (like Gemini's Google Search) are dropped
 * for backups. If everything fails, the primary's error is thrown.
 */
export function withFallbacks(
  primary: LanguageModelV4,
  backups: Backup[],
  { onSwitch, toBackupPrompt, now = Date.now, state = sharedState }: FallbackOptions = {},
): LanguageModelV4 {
  const cooling = (m: LanguageModelV4) => now() < (state.get(keyOf(m)) ?? 0);
  const cool = (m: LanguageModelV4) => state.set(keyOf(m), now() + COOLDOWN_MS);

  async function run<T>(call: (m: LanguageModelV4, o: LanguageModelV4CallOptions) => PromiseLike<T>, options: LanguageModelV4CallOptions) {
    let firstError: unknown;
    const triedPrimary = !backups.length || !cooling(primary);
    if (triedPrimary) {
      try {
        return await call(primary, options);
      } catch (error) {
        if (!backups.length || !isQuotaError(error)) throw error;
        cool(primary);
        firstError = error;
      }
    }

    let backupOptions: LanguageModelV4CallOptions | undefined;
    for (const { label, model } of backups) {
      if (cooling(model)) continue;
      backupOptions ??= {
        ...options,
        prompt: toBackupPrompt ? await toBackupPrompt(options.prompt) : options.prompt,
        tools: options.tools?.filter((t) => t.type === 'function'),
      };
      try {
        const result = await call(model, backupOptions);
        onSwitch?.(label);
        return result;
      } catch (error) {
        console.warn(`[models] backup ${label} failed: ${(error as Error)?.message ?? error}`);
        if (isQuotaError(error)) cool(model);
        firstError ??= error;
      }
    }
    // Every backup failed or was cooling down: if the primary was skipped, give it one more try
    // (its error, e.g. "free limit reached", is the clearest one to show).
    if (!triedPrimary) return call(primary, options);
    throw firstError;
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
