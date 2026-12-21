export const RATE_LIMIT_MESSAGE = 'Free limit reached, try again in a minute.';
export const API_KEY_MESSAGE =
  'Missing Gemini API key. Add GOOGLE_GENERATIVE_AI_API_KEY to .env.local and restart.';
export const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

type ErrorLike = { name?: string; message?: string; statusCode?: number; cause?: unknown; lastError?: unknown };

/** The error plus everything it wraps (SDK retries keep the real error in lastError/cause). */
function chain(err: unknown): ErrorLike[] {
  const out: ErrorLike[] = [];
  let cur: unknown = err;
  while (cur && typeof cur === 'object' && out.length < 5) {
    const e = cur as ErrorLike;
    out.push(e);
    cur = e.lastError ?? e.cause;
  }
  return out;
}

/** Turns any model/API error into a short message a person can act on. */
export function friendlyError(err: unknown): string {
  for (const e of chain(err)) {
    const text = `${e.name ?? ''} ${e.message ?? ''}`;
    if (e.statusCode === 429 || /RESOURCE_EXHAUSTED|quota/i.test(text)) return RATE_LIMIT_MESSAGE;
    if (/LoadAPIKeyError|api key/i.test(text)) return API_KEY_MESSAGE;
  }
  return GENERIC_MESSAGE;
}
