import { it, expect } from 'vitest';
import { BACKUP_PROVIDERS, buildBackups } from './backups';

it('uses only providers whose keys are set, in the configured order', () => {
  const backups = buildBackups({ OPENROUTER_API_KEY: 'k1', GROQ_API_KEY: ' k2 ', GITHUB_MODELS_TOKEN: '' });
  expect(backups.map((b) => b.label)).toEqual(['Groq', 'OpenRouter']);
  expect(backups[0].model.modelId).toBe('openai/gpt-oss-120b');
});

it('needs both Cloudflare values', () => {
  expect(buildBackups({ CLOUDFLARE_API_TOKEN: 't' })).toEqual([]);
  expect(buildBackups({ CLOUDFLARE_API_TOKEN: 't', CLOUDFLARE_ACCOUNT_ID: 'acc' }).map((b) => b.label)).toEqual(['Cloudflare']);
});

it('has no backups without keys', () => {
  expect(buildBackups({})).toEqual([]);
  expect(BACKUP_PROVIDERS.map((p) => p.label)).toEqual(['GitHub Models', 'Groq', 'Cerebras', 'OpenRouter', 'Cloudflare']);
});
