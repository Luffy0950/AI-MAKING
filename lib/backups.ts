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
  /** Rewrites the JSON request body for providers that differ from the OpenAI format. */
  fixBody?: (body: string) => string;
};

/**
 * Cloudflare wants every message's content as one string: it rejects `content: null` (assistant
 * messages that only call tools) and lists of text parts (how attached-file text arrives).
 */
export function nullContentToEmpty(body: string): string {
  try {
    const json = JSON.parse(body) as { messages?: { content?: unknown }[] };
    for (const m of json.messages ?? []) {
      if (m.content === null) m.content = '';
      else if (Array.isArray(m.content)) {
        m.content = m.content.map((p: { text?: unknown }) => (typeof p?.text === 'string' ? p.text : '')).filter(Boolean).join('\n\n');
      }
    }
    return JSON.stringify(json);
  } catch {
    return body;
  }
}

/**
 * Free backup AIs, tried in this order when Gemini's free limit is reached.
 * All speak the OpenAI-style API. Add a key to .env.local to turn one on.
 */
export const BACKUP_PROVIDERS: Provider[] = [
  { label: 'GitHub Models', keys: ['GITHUB_MODELS_TOKEN'], baseURL: () => 'https://models.github.ai/inference', model: 'openai/gpt-4.1-mini' },
  { label: 'Groq', keys: ['GROQ_API_KEY'], baseURL: () => 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b' },
  // "openrouter/free" picks any available $0 model, so one busy free model doesn't block it.
  { label: 'OpenRouter', keys: ['OPENROUTER_API_KEY'], baseURL: () => 'https://openrouter.ai/api/v1', model: 'openrouter/free' },
  {
    label: 'Cloudflare',
    keys: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
    baseURL: (env) => `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID!.trim()}/ai/v1`,
    model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    fixBody: nullContentToEmpty,
  },
];

/** Other names people use for the same key. */
const ALIASES: Record<string, string> = { CLOUDFLARE_API_KEY: 'CLOUDFLARE_API_TOKEN' };

/** The backups whose keys are set in `env`, in order. */
export function buildBackups(raw: Env): Backup[] {
  const env: Env = { ...raw };
  for (const [alias, name] of Object.entries(ALIASES)) if (!env[name]?.trim() && env[alias]?.trim()) env[name] = env[alias];
  return BACKUP_PROVIDERS.filter((p) => p.keys.every((k) => env[k]?.trim())).map((p) => ({
    label: p.label,
    model: createOpenAICompatible({
      name: p.label.toLowerCase().replace(/\s+/g, '-'),
      baseURL: p.baseURL(env),
      apiKey: env[p.keys[0]]!.trim(),
      ...(p.fixBody && {
        fetch: ((url, init) =>
          fetch(url, typeof init?.body === 'string' ? { ...init, body: p.fixBody!(init.body) } : init)) as typeof fetch,
      }),
    })(p.model),
  }));
}
