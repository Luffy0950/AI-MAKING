import type { LanguageModelV4, LanguageModelV4CallOptions, LanguageModelV4Prompt } from '@ai-sdk/provider';
import { retryAfterMs } from './retry-time';

/** How long to skip a model after a quota error that does not say how long to wait. */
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

/** Every AI is out of free quota. retryAt is when the first one takes requests again (ms since 1970). */
export class AllBusyError extends Error {
  name = 'AllBusyError';
  constructor(
    readonly retryAt: number,
    readonly cause: unknown,
  ) {
    super('Every AI is out of free quota.');
  }
}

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
  // Rest a model for as long as its error asks (a daily limit waits until the daily reset).
  const cool = (m: LanguageModelV4, error: unknown) => state.set(keyOf(m), now() + (retryAfterMs(error, now()) ?? COOLDOWN_MS));
  const allModels = [primary, ...backups.map((b) => b.model)];
  const busy = (error: unknown) => {
    if (!isQuotaError(error)) return error;
    const times = allModels.map((m) => state.get(keyOf(m)) ?? 0).filter((t) => t > now());
    return times.length ? new AllBusyError(Math.min(...times), error) : error;
  };

  async function run<T>(call: (m: LanguageModelV4, o: LanguageModelV4CallOptions) => PromiseLike<T>, options: LanguageModelV4CallOptions) {
    let firstError: unknown;
    const triedPrimary = !backups.length || !cooling(primary);
    if (triedPrimary) {
      try {
        return await call(primary, options);
      } catch (error) {
        if (!isQuotaError(error)) throw error;
        cool(primary, error);
        if (!backups.length) throw busy(error);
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
        if (isQuotaError(error)) cool(model, error);
        firstError ??= error;
      }
    }
    // Every backup failed or was cooling down: if the primary was skipped, give it one more try
    // (its error, e.g. "free limit reached", is the clearest one to show).
    if (!triedPrimary) {
      try {
        return await call(primary, options);
      } catch (error) {
        if (isQuotaError(error)) cool(primary, error);
        throw busy(error);
      }
    }
    throw busy(firstError);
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
