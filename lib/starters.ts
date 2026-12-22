/** Starter cards on an empty chat. Picking one fills the box; the person finishes the sentence. */
export type Starter = { id: 'report' | 'app' | 'idea' | 'file'; label: string; hint: string; prompt: string };

export const STARTERS: Starter[] = [
  { id: 'report', label: 'Write a report', hint: 'Weekly, incident or project', prompt: 'Write a report about ' },
  { id: 'app', label: 'Build a small app', hint: 'Calculator, form, tracker', prompt: 'Build a simple app that ' },
  { id: 'idea', label: 'Explain or brainstorm', hint: 'Any topic, any language', prompt: 'Explain in simple words ' },
  { id: 'file', label: 'Summarize a file', hint: 'PDF, Word, Excel, CSV', prompt: 'Summarize the attached file and list ' },
];

/** Up to two letters for the avatar: first and last word of the name. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}
