// The one line to change when switching models.
// gemini-3.5-flash-lite works on the free tier (gemini-2.5-flash is closed to new users).
export const MODEL_ID = 'gemini-3.5-flash-lite';

// Google Search grounding (web sources). Off for now: this account's free tier
// returns "quota exceeded" for search. Set to true when search quota is available.
/** Backup model on OpenRouter, used when Gemini's free quota runs out (needs OPENROUTER_API_KEY).
 *  "openrouter/free" picks any available free model ($0), so one busy model doesn't block it. */
export const BACKUP_MODEL_ID = 'openrouter/free';
export const BACKUP_LABEL = 'OpenRouter';

export const WEB_SEARCH = false;
