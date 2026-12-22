import { it, expect, vi } from 'vitest';
import type { LanguageModelV4, LanguageModelV4CallOptions } from '@ai-sdk/provider';
import { AllBusyError, isQuotaError, withFallbacks } from './models';

function fake(id: string, fail?: unknown): LanguageModelV4 & { calls: LanguageModelV4CallOptions[] } {
  const calls: LanguageModelV4CallOptions[] = [];
  const run = async (o: LanguageModelV4CallOptions) => {
    calls.push(o);
    if (fail) throw fail;
    return { id } as never;
  };
  return { specificationVersion: 'v4', provider: id, modelId: id, supportedUrls: {}, calls, doGenerate: vi.fn(run), doStream: vi.fn(run) } as never;
}

const quota = Object.assign(new Error('Resource has been exhausted (e.g. check quota).'), { statusCode: 429 });
const badKey = Object.assign(new Error('Unauthorized'), { statusCode: 401 });
const opts = (): LanguageModelV4CallOptions =>
  ({
    prompt: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
    tools: [
      { type: 'function', name: 'create_report', inputSchema: {} },
      { type: 'provider', id: 'google.google_search', name: 'google_search', args: {} },
    ],
  }) as never;
const fresh = () => ({ now: () => 0, state: new Map<string, number>() });

it('recognises quota and overload errors, including wrapped ones', async () => {
  expect(isQuotaError(quota)).toBe(true);
  expect(isQuotaError({ statusCode: 503 })).toBe(true);
  expect(isQuotaError(new Error('x', { cause: { message: 'RESOURCE_EXHAUSTED' } }))).toBe(true);
  expect(isQuotaError({ statusCode: 400, message: 'bad request' })).toBe(false);
  expect(isQuotaError(new Error('API key not valid'))).toBe(false);
});

it('uses the primary model when it works', async () => {
  const onSwitch = vi.fn();
  const b = fake('b');
  const m = withFallbacks(fake('gemini'), [{ label: 'B', model: b }], { ...fresh(), onSwitch });
  expect(await m.doStream(opts())).toEqual({ id: 'gemini' });
  expect(b.calls).toHaveLength(0);
  expect(onSwitch).not.toHaveBeenCalled();
});

it('on a quota error tries each backup in order until one works', async () => {
  const onSwitch = vi.fn();
  const toBackupPrompt = vi.fn(async () => [{ role: 'user', content: [{ type: 'text', text: 'converted' }] }] as never);
  const b1 = fake('b1', quota);
  const b2 = fake('b2', badKey); // broken backup: skipped, not fatal
  const b3 = fake('b3');
  const m = withFallbacks(fake('gemini', quota), [{ label: 'One', model: b1 }, { label: 'Two', model: b2 }, { label: 'Three', model: b3 }], {
    ...fresh(),
    onSwitch,
    toBackupPrompt,
  });
  expect(await m.doStream(opts())).toEqual({ id: 'b3' });
  expect(onSwitch).toHaveBeenLastCalledWith('Three');
  expect(b3.calls[0].tools?.map((t) => t.name)).toEqual(['create_report']);
  expect(b3.calls[0].prompt).toEqual([{ role: 'user', content: [{ type: 'text', text: 'converted' }] }]);
  expect(toBackupPrompt).toHaveBeenCalledOnce(); // converted once, reused for every backup
});

it('skips a model for a minute after its quota error, then tries it again', async () => {
  let t = 0;
  const state = new Map<string, number>();
  const gemini = fake('gemini', quota);
  const b1 = fake('b1', quota);
  const b2 = fake('b2');
  const m = withFallbacks(gemini, [{ label: 'One', model: b1 }, { label: 'Two', model: b2 }], { now: () => t, state });
  await m.doStream(opts());
  t = 30_000;
  await m.doGenerate(opts());
  expect(gemini.calls).toHaveLength(1);
  expect(b1.calls).toHaveLength(1);
  expect(b2.calls).toHaveLength(2);
  t = 61_000;
  await m.doStream(opts());
  expect(gemini.calls).toHaveLength(2);
});

const busy = (cause: unknown, retryAt: number) => expect.objectContaining({ name: 'AllBusyError', cause, retryAt });

it('rethrows non-quota primary errors; when every AI is out of quota, says when the first is back', async () => {
  const bad = Object.assign(new Error('bad request'), { statusCode: 400 });
  await expect(withFallbacks(fake('gemini', bad), [{ label: 'B', model: fake('b') }], fresh()).doStream(opts())).rejects.toBe(bad);
  await expect(withFallbacks(fake('gemini', quota), [], fresh()).doStream(opts())).rejects.toEqual(busy(quota, 60_000));
  await expect(
    withFallbacks(fake('gemini', quota), [{ label: 'B', model: fake('b', badKey) }], fresh()).doStream(opts()),
  ).rejects.toEqual(busy(quota, 60_000));
});

it('waits as long as each AI asks and reports the soonest time one comes back', async () => {
  const slow = Object.assign(new Error('rate limit'), { statusCode: 429, responseHeaders: { 'retry-after': '600' } });
  const soon = Object.assign(new Error('rate limit'), { statusCode: 429, responseHeaders: { 'retry-after': '120' } });
  const state = new Map<string, number>();
  const m = withFallbacks(fake('gemini', slow), [{ label: 'B', model: fake('b', soon) }], { now: () => 0, state });
  const err = await Promise.resolve(m.doStream(opts())).catch((e: unknown) => e as AllBusyError);
  expect(err).toBeInstanceOf(AllBusyError);
  expect((err as AllBusyError).retryAt).toBe(120_000);
  expect(state.get('gemini:gemini')).toBe(600_000);
});

it('gives a cooling primary one more try when every backup fails', async () => {
  const state = new Map<string, number>([['gemini:gemini', 60_000]]);
  const gemini = fake('gemini', quota);
  const m = withFallbacks(gemini, [{ label: 'B', model: fake('b', badKey) }], { now: () => 0, state });
  await expect(m.doStream(opts())).rejects.toEqual(busy(quota, 60_000));
  expect(gemini.calls).toHaveLength(1);
});
