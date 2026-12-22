export type AppPartStatus = 'building' | 'done' | 'too-big' | 'hidden';

/**
 * What the chat shows for one create_app call. `live` is true while this
 * message's answer is still streaming: a call left unfinished after that was
 * cut off (the app was too long for the AI's answer).
 */
export function appPartStatus(part: { state?: string; output?: { ok?: boolean } }, live: boolean): AppPartStatus {
  if (part.state === 'input-streaming' || part.state === 'input-available') return live ? 'building' : 'too-big';
  if (part.state === 'output-error') return 'too-big';
  if (part.state === 'output-available') return part.output?.ok === false ? 'hidden' : 'done';
  return 'hidden';
}
