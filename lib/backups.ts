import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { Backup } from './models';

type Env = Record<string, string | undefined>;

type Provider = {
  label: string;
  /** .env.local names this provider needs; it is skipped unless all are set. */
  keys: string[];
  baseURL: (env: Env) => string;
  /** Change a model here if a provider renames or retires it. */
  model: string;
};

/**
 * Free backup AIs, tried in this order when Gemini's free limit is reached.
 * All speak the OpenAI-style API. Add a key to .env.local to turn one on.
 */
export const BACKUP_PROVIDERS: Provider[] = [
  { label: 'GitHub Models', keys: ['GITHUB_MODELS_TOKEN'], baseURL: () => 'https://models.github.ai/inference', model: 'openai/gpt-4.1-mini' },
  { label: 'Groq', keys: ['GROQ_API_KEY'], baseURL: () => 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b' },
  { label: 'Cerebras', keys: ['CEREBRAS_API_KEY'], baseURL: () => 'https://api.cerebras.ai/v1', model: 'gpt-oss-120b' },
  // "openrouter/free" picks any available $0 model, so one busy free model doesn't block it.
  { label: 'OpenRouter', keys: ['OPENROUTER_API_KEY'], baseURL: () => 'https://openrouter.ai/api/v1', model: 'openrouter/free' },
  {
    label: 'Cloudflare',
    keys: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
    baseURL: (env) => `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID!.trim()}/ai/v1`,
    model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  },
];

/** The backups whose keys are set in `env`, in order. */
export function buildBackups(env: Env): Backup[] {
  return BACKUP_PROVIDERS.filter((p) => p.keys.every((k) => env[k]?.trim())).map((p) => ({
    label: p.label,
    model: createOpenAICompatible({
      name: p.label.toLowerCase().replace(/\s+/g, '-'),
      baseURL: p.baseURL(env),
      apiKey: env[p.keys[0]]!.trim(),
    })(p.model),
  }));
}
