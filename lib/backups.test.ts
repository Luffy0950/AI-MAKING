import { it, expect } from 'vitest';
import { BACKUP_PROVIDERS, buildBackups } from './backups';

it('uses only providers whose keys are set, in the configured order', async () => {
  const backups = buildBackups({ OPENROUTER_API_KEY: 'k1', GROQ_API_KEY: ' k2 ', GITHUB_MODELS_TOKEN: '' });
  expect(backups.map((b) => b.label)).toEqual(['Groq', 'OpenRouter']);
  expect(backups[0].model.modelId).toBe('openai/gpt-oss-120b');
});

it('needs both Cloudflare values', async () => {
  expect(buildBackups({ CLOUDFLARE_API_TOKEN: 't' })).toEqual([]);
  expect(buildBackups({ CLOUDFLARE_API_TOKEN: 't', CLOUDFLARE_ACCOUNT_ID: 'acc' }).map((b) => b.label)).toEqual(['Cloudflare']);
});

it('has no backups without keys', async () => {
  expect(buildBackups({})).toEqual([]);
  expect(BACKUP_PROVIDERS.map((p) => p.label)).toEqual(['GitHub Models', 'Groq', 'OpenRouter', 'Cloudflare']);
});

it('accepts CLOUDFLARE_API_KEY as another name for the token', async () => {
  expect(buildBackups({ CLOUDFLARE_API_KEY: 't', CLOUDFLARE_ACCOUNT_ID: 'acc' }).map((b) => b.label)).toEqual(['Cloudflare']);
});

it('sends empty text instead of null message content (Cloudflare rejects null)', async () => {
  const { nullContentToEmpty } = await import('./backups');
  const body = JSON.stringify({ messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: null, tool_calls: [] }] });
  expect(JSON.parse(nullContentToEmpty(body)).messages[1].content).toBe('');
  expect(nullContentToEmpty('not json')).toBe('not json');
});

it('joins multi-part text content into one string for Cloudflare', async () => {
  const { nullContentToEmpty } = await import('./backups');
  const body = JSON.stringify({ messages: [{ role: 'user', content: [{ type: 'text', text: 'Summarize:' }, { type: 'text', text: 'Water off.' }] }] });
  expect(JSON.parse(nullContentToEmpty(body)).messages[0].content).toBe('Summarize:\n\nWater off.');
});
