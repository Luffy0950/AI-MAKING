export type AppPartStatus = 'building' | 'done' | 'failed' | 'hidden';

/** Shown when an app call failed and the answer ended without a working try. */
export const APP_FAILED = "B-AI couldn't finish this app. Ask again, maybe for a simpler version.";

type Part = { state?: string; output?: { ok?: boolean } };

/**
 * What the chat shows for one create_app call. `live` is true while this
 * message's answer is still streaming: until then a failed try may be retried,
 * so it shows as building. After that, an unfinished or failed call is failed
 * (it may have been cut off, or its check found problems the AI didn't fix).
 */
export function appPartStatus(part: Part, live: boolean): AppPartStatus {
  if (part.state === 'output-available' && part.output?.ok !== false) return 'done';
  if (
    part.state === 'input-streaming' ||
    part.state === 'input-available' ||
    part.state === 'output-error' ||
    part.state === 'output-available'
  ) {
    return live ? 'building' : 'failed';
  }
  return 'hidden';
}

/**
 * Statuses for all create_app calls of one message, in order. An unfinished or
 * failed try is hidden when a later try in the same message is building or done.
 */
export function appPartStatuses(parts: Part[], live: boolean): AppPartStatus[] {
  const statuses = parts.map((p) => appPartStatus(p, live));
  return statuses.map((s, i) =>
    (s === 'failed' || s === 'building') && statuses.slice(i + 1).some((later) => later === 'done' || later === 'building')
      ? 'hidden'
      : s,
  );
}
