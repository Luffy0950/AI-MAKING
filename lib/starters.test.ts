import { it, expect } from 'vitest';
import { STARTERS, initials } from './starters';

it('offers four starters, each with a label and a prompt the person can finish', async () => {
  expect(STARTERS).toHaveLength(4);
  for (const s of STARTERS) {
    expect(s.label.length).toBeGreaterThan(0);
    expect(s.prompt.endsWith(' ')).toBe(true);
  }
});

it('takes up to two initials from a display name', async () => {
  expect(initials('Troy Christian Ayento')).toBe('TA');
  expect(initials('  troy ')).toBe('T');
  expect(initials('')).toBe('?');
});
