import { expect, it, vi } from 'vitest';
import { usageRecorder } from './usage-recorder';

it('writes one entry per request, with the time taken and the AI that answered', async () => {
  const write = vi.fn();
  let now = 1000;
  const r = usageRecorder({ userId: 'u1', write, clock: () => now });
  now = 2500;
  r.provider('OpenRouter');
  r.done({ inputTokens: 10, outputTokens: 4 });
  r.failed('again');
  expect(write).toHaveBeenCalledTimes(1);
  expect(write).toHaveBeenCalledWith({ userId: 'u1', provider: 'OpenRouter', ok: true, ms: 1500, inputTokens: 10, outputTokens: 4 });
});

it('records failures and keeps going if the log cannot be written', async () => {
  const r = usageRecorder({ userId: 'u1', write: () => { throw new Error('disk full'); }, clock: () => 0 });
  expect(() => r.failed('Rate limit reached')).not.toThrow();
});
