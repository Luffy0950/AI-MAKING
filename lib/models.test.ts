import { it, expect, vi } from 'vitest';
import type { LanguageModelV4, LanguageModelV4CallOptions } from '@ai-sdk/provider';
import { isQuotaError, withFallback } from './models';

function fake(id: string, fail?: unknown): LanguageModelV4 & { calls: LanguageModelV4CallOptions[] } {
  const calls: LanguageModelV4CallOptions[] = [];
  return {
    specificationVersion: 'v4',
    provider: id,
    modelId: id,
    supportedUrls: {},
    calls,
    doGenerate: vi.fn(async (o: LanguageModelV4CallOptions) => {
      calls.push(o);
      if (fail) throw fail;
      return { id } as never;
    }),
    doStream: vi.fn(async (o: LanguageModelV4CallOptions) => {
      calls.push(o);
      if (fail) throw fail;
      return { id } as never;
    }),
  } as never;
}

const quota = Object.assign(new Error('Resource has been exhausted (e.g. check quota).'), { statusCode: 429 });
const opts = (): LanguageModelV4CallOptions =>
  ({
    prompt: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
    tools: [
      { type: 'function', name: 'create_report', inputSchema: {} },
      { type: 'provider', id: 'google.google_search', name: 'google_search', args: {} },
    ],
  }) as never;

it('recognises quota and overload errors, including wrapped ones', () => {
  expect(isQuotaError(quota)).toBe(true);
  expect(isQuotaError({ statusCode: 503 })).toBe(true);
  expect(isQuotaError(new Error('x', { cause: { message: 'RESOURCE_EXHAUSTED' } }))).toBe(true);
  expect(isQuotaError({ statusCode: 400, message: 'bad request' })).toBe(false);
  expect(isQuotaError(new Error('API key not valid'))).toBe(false);
});

it('uses the primary model when it works', async () => {
  const primary = fake('gemini');
  const backup = fake('groq');
  const onSwitch = vi.fn();
  const m = withFallback(primary, backup, { onSwitch, now: () => 0, state: { until: 0 } });
  expect(await m.doStream(opts())).toEqual({ id: 'gemini' });
  expect(backup.calls).toHaveLength(0);
  expect(onSwitch).not.toHaveBeenCalled();
});

it('switches to the backup on a quota error, drops provider-only tools and converts the prompt', async () => {
  const primary = fake('gemini', quota);
  const backup = fake('groq');
  const onSwitch = vi.fn();
  const toBackupPrompt = vi.fn(async () => [{ role: 'user', content: [{ type: 'text', text: 'converted' }] }] as never);
  const m = withFallback(primary, backup, { onSwitch, toBackupPrompt, now: () => 0, state: { until: 0 } });
  expect(await m.doStream(opts())).toEqual({ id: 'groq' });
  expect(onSwitch).toHaveBeenCalledOnce();
  expect(backup.calls[0].tools?.map((t) => t.name)).toEqual(['create_report']);
  expect(backup.calls[0].prompt).toEqual([{ role: 'user', content: [{ type: 'text', text: 'converted' }] }]);
});

it('keeps using the backup for a minute after a quota error, then tries the primary again', async () => {
  let t = 0;
  const primary = fake('gemini', quota);
  const backup = fake('groq');
  const m = withFallback(primary, backup, { now: () => t, state: { until: 0 } });
  await m.doStream(opts());
  t = 30_000;
  await m.doGenerate(opts());
  expect(primary.calls).toHaveLength(1); // skipped during the cooldown
  t = 61_000;
  await m.doStream(opts());
  expect(primary.calls).toHaveLength(2);
});

it('rethrows other errors, and quota errors when there is no backup', async () => {
  const bad = Object.assign(new Error('bad request'), { statusCode: 400 });
  await expect(withFallback(fake('gemini', bad), fake('groq'), { now: () => 0, state: { until: 0 } }).doStream(opts())).rejects.toBe(bad);
  await expect(withFallback(fake('gemini', quota), undefined, { now: () => 0, state: { until: 0 } }).doStream(opts())).rejects.toBe(quota);
});
