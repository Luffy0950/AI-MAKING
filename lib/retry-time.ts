type ErrorLike = {
  message?: string;
  statusCode?: number;
  responseHeaders?: Record<string, string | undefined>;
  responseBody?: string;
  cause?: unknown;
  lastError?: unknown;
};

function chain(err: unknown): ErrorLike[] {
  const out: ErrorLike[] = [];
  for (let cur = err; cur && typeof cur === 'object' && out.length < 6; ) {
    const e = cur as ErrorLike;
    out.push(e);
    cur = e.lastError ?? e.cause;
  }
  return out;
}

/** Midnight in California, when Google's daily free quota resets (4 PM or 3 PM in the Philippines). */
export function nextPacificMidnight(now: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(new Date(now));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const sinceMidnight = (get('hour') * 3600 + get('minute') * 60 + get('second')) * 1000 + (now % 1000);
  return now - sinceMidnight + 24 * 3600_000;
}

/**
 * How long until a rate-limited AI takes requests again: from the retry headers, Gemini's "retry in 41s",
 * or the daily reset for a daily limit. Undefined when the error does not say.
 */
export function retryAfterMs(err: unknown, now = Date.now()): number | undefined {
  const errors = chain(err);
  for (const e of errors) {
    const h = Object.fromEntries(Object.entries(e.responseHeaders ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    if (h['retry-after-ms'] && Number(h['retry-after-ms']) > 0) return Number(h['retry-after-ms']);
    if (h['retry-after']) {
      const secs = Number(h['retry-after']);
      if (secs > 0) return secs * 1000;
      const date = Date.parse(h['retry-after']);
      if (date > now) return date - now;
    }
    const reset = Number(h['x-ratelimit-reset']);
    if (reset > now) return reset - now; // OpenRouter: a time in milliseconds
    const text = `${e.message ?? ''} ${e.responseBody ?? ''}`;
    const m = /retry in ([\d.]+)\s*s/i.exec(text) ?? /"retryDelay"\s*:\s*"([\d.]+)s"/.exec(text);
    if (m) return Math.round(Number(m[1]) * 1000);
  }
  const text = errors.map((e) => `${e.message ?? ''} ${e.responseBody ?? ''}`).join(' ');
  const limited = errors.some((e) => e.statusCode === 429) || /RESOURCE_EXHAUSTED|quota/i.test(text);
  if (limited && /PerDay|daily|per day/i.test(text)) return nextPacificMidnight(now) - now;
  return undefined;
}

function roughly(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (ms < 90_000) return `${Math.max(5, Math.round(ms / 5000) * 5)} seconds`;
  if (min < 60) return `${min} minutes`;
  const hours = Math.round(min / 60);
  return hours === 1 ? '1 hour' : `${hours} hours`;
}

/** The message shown when every AI is out of free quota, with the time to come back in Philippine time. */
export function backAtMessage(retryAt: number, now = Date.now()): string {
  const wait = Math.max(0, retryAt - now);
  const reason = wait >= 60 * 60_000 ? "All the free AIs have used up today's limit." : 'All the free AIs are busy right now.';
  if (wait < 90_000) return `${reason} Try again in about ${roughly(wait)}.`;
  const at = new Date(retryAt).toLocaleTimeString('en-US', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' });
  return `${reason} B-AI will be back at ${at} (in about ${roughly(wait)}).`;
}
