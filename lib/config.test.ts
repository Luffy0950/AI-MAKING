import { it, expect } from 'vitest';
import { MODEL_ID } from './config';
import { SYSTEM_PROMPT } from './system-prompt';

it('names a gemini model', () => expect(MODEL_ID).toMatch(/^gemini-/));

it('system prompt asks for a suggestions block', () => {
  expect(SYSTEM_PROMPT).toContain('```suggestions');
});

it('system prompt teaches the report, table and calculate tools', () => {
  for (const s of ['create_report', 'analyze_table', 'calculate', '________________', 'revises', 'Only add headerLines']) {
    expect(SYSTEM_PROMPT).toContain(s);
  }
});
