// The one line to change when switching models.
// gemini-3.5-flash-lite works on the free tier (gemini-2.5-flash is closed to new users).
export const MODEL_ID = 'gemini-3.5-flash-lite';

// Google Search grounding (web sources). Off for now: this account's free tier
// returns "quota exceeded" for search. Set to true when search quota is available.
/** Backup model on Groq, used when Gemini's free quota runs out (needs GROQ_API_KEY). */
export const BACKUP_MODEL_ID = 'openai/gpt-oss-120b';
export const BACKUP_LABEL = 'Groq';

export const WEB_SEARCH = false;
