import { it, expect } from 'vitest';
import { friendlyError, RATE_LIMIT_MESSAGE, DAILY_LIMIT_MESSAGE, API_KEY_MESSAGE, GENERIC_MESSAGE } from './errors';

it('maps HTTP 429 to the rate-limit message', async () => {
  expect(friendlyError(Object.assign(new Error('Too Many Requests'), { statusCode: 429 }))).toBe(RATE_LIMIT_MESSAGE);
});

it('maps RESOURCE_EXHAUSTED to the rate-limit message', async () => {
  expect(friendlyError(new Error('{"status":"RESOURCE_EXHAUSTED"}'))).toBe(RATE_LIMIT_MESSAGE);
});

it('finds a 429 wrapped by retries (lastError / cause)', async () => {
  const inner = Object.assign(new Error('quota'), { statusCode: 429 });
  expect(friendlyError(Object.assign(new Error('Failed after 3 attempts'), { lastError: inner }))).toBe(RATE_LIMIT_MESSAGE);
  expect(friendlyError(new Error('wrapped', { cause: inner }))).toBe(RATE_LIMIT_MESSAGE);
});

it('maps a per-day quota error to the daily-limit message', async () => {
  const e = Object.assign(new Error('Quota exceeded for metric: generate_content_free_tier_requests, limit: GenerateRequestsPerDayPerProjectPerModel-FreeTier'), { statusCode: 429 });
  expect(friendlyError(e)).toBe(DAILY_LIMIT_MESSAGE);
  expect(DAILY_LIMIT_MESSAGE).toBe('Daily free limit reached, try again tomorrow.');
});

it('maps a missing or invalid API key to the API-key message', async () => {
  const loadErr = Object.assign(new Error('Google Generative AI API key is missing.'), { name: 'AI_LoadAPIKeyError' });
  expect(friendlyError(loadErr)).toBe(API_KEY_MESSAGE);
  expect(friendlyError(new Error('API key not valid. Please pass a valid API key.'))).toBe(API_KEY_MESSAGE);
});

it('falls back to a generic message', async () => {
  expect(friendlyError(new Error('boom'))).toBe(GENERIC_MESSAGE);
  expect(friendlyError(undefined)).toBe(GENERIC_MESSAGE);
});

it('uses the exact copy from the spec', async () => {
  expect(RATE_LIMIT_MESSAGE).toBe('Free limit reached, try again in a minute.');
  expect(API_KEY_MESSAGE).toBe('Missing Gemini API key. Add GOOGLE_GENERATIVE_AI_API_KEY to .env.local and restart.');
  expect(GENERIC_MESSAGE).toBe('Something went wrong. Please try again.');
});

it('tells people what time B-AI is back when every AI is out of quota', async () => {
  const now = Date.parse('2026-12-22T05:00:00Z');
  const err = Object.assign(new Error('Every AI is out of free quota.'), { name: 'AllBusyError', retryAt: now + 3 * 3600_000 });
  expect(friendlyError(err, now)).toBe("All the free AIs have used up today's limit. B-AI will be back at 4:00 PM (in about 3 hours).");
});
