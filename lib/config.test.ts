import { it, expect } from 'vitest';
import { MODEL_ID } from './config';
import { SYSTEM_PROMPT } from './system-prompt';

it('names a gemini model', () => expect(MODEL_ID).toMatch(/^gemini-/));

it('system prompt asks for a suggestions block', () => {
  expect(SYSTEM_PROMPT).toContain('```suggestions');
});
