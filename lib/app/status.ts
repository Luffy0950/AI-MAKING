export type AppPartStatus = 'building' | 'done' | 'too-big' | 'hidden';

/**
 * What the chat shows for one create_app call. `live` is true while this
 * message's answer is still streaming: a call left unfinished after that was
 * cut off (the app was too long for the AI's answer).
 */
export function appPartStatus(part: { state?: string; output?: { ok?: boolean } }, live: boolean): AppPartStatus {
  if (part.state === 'input-streaming' || part.state === 'input-available') return live ? 'building' : 'too-big';
  // A failed call while the answer is still coming: the AI may retry.
  if (part.state === 'output-error') return live ? 'building' : 'too-big';
  if (part.state === 'output-available') return part.output?.ok === false ? 'hidden' : 'done';
  return 'hidden';
}

/**
 * Statuses for all create_app calls of one message, in order. An unfinished or
 * failed try is hidden when a later try in the same message is building or done.
 */
export function appPartStatuses(parts: { state?: string; output?: { ok?: boolean } }[], live: boolean): AppPartStatus[] {
  const statuses = parts.map((p) => appPartStatus(p, live));
  return statuses.map((s, i) =>
    (s === 'too-big' || s === 'building') && statuses.slice(i + 1).some((later) => later === 'done' || later === 'building')
      ? 'hidden'
      : s,
  );
}
