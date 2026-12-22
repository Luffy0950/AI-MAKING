import { expect, it } from 'vitest';
import { backAtMessage, nextPacificMidnight, retryAfterMs } from './retry-time';

const NOW = Date.parse('2026-12-22T05:00:00Z'); // 1:00 PM in Manila

it('reads how long to wait from headers and Gemini error text', async () => {
  expect(retryAfterMs({ statusCode: 429, responseHeaders: { 'retry-after': '30' } }, NOW)).toBe(30_000);
  expect(retryAfterMs({ statusCode: 429, responseHeaders: { 'retry-after-ms': '1500' } }, NOW)).toBe(1500);
  expect(retryAfterMs({ statusCode: 429, responseHeaders: { 'x-ratelimit-reset': String(NOW + 90_000) } }, NOW)).toBe(90_000);
  expect(retryAfterMs({ message: 'Quota exceeded. Please retry in 41.2s.' }, NOW)).toBe(41_200);
  expect(retryAfterMs({ responseBody: '{"retryDelay": "17s"}' }, NOW)).toBe(17_000);
  expect(retryAfterMs({ cause: { message: 'Please retry in 5s' } }, NOW)).toBe(5000);
});

it('waits until the daily reset for a daily limit with no wait time given', async () => {
  const err = { statusCode: 429, message: 'Quota exceeded for metric GenerateRequestsPerDayPerProjectPerModel' };
  expect(NOW + retryAfterMs(err, NOW)!).toBe(nextPacificMidnight(NOW));
  expect(retryAfterMs({ statusCode: 500, message: 'boom' }, NOW)).toBeUndefined();
});

it('finds the next midnight in California (4 PM in Manila in winter)', async () => {
  expect(new Date(nextPacificMidnight(NOW)).toISOString()).toBe('2026-12-22T08:00:00.000Z');
});

it('says what time to come back, in Philippine time', async () => {
  expect(backAtMessage(NOW + 40_000, NOW)).toBe('All the free AIs are busy right now. Try again in about 40 seconds.');
  expect(backAtMessage(NOW + 3 * 3600_000, NOW)).toBe(
    "All the free AIs have used up today's limit. B-AI will be back at 4:00 PM (in about 3 hours).",
  );
  expect(backAtMessage(NOW + 10 * 60_000, NOW)).toBe('All the free AIs are busy right now. B-AI will be back at 1:10 PM (in about 10 minutes).');
});
