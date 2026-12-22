import { it, expect } from 'vitest';
import { appPartStatus, appPartStatuses } from './status';

it('shows building only while the answer is still coming', () => {
  expect(appPartStatus({ state: 'input-streaming' }, true)).toBe('building');
  expect(appPartStatus({ state: 'input-available' }, true)).toBe('building');
});

it('treats a call left unfinished after the answer ended as too big', () => {
  expect(appPartStatus({ state: 'input-streaming' }, false)).toBe('too-big');
  expect(appPartStatus({ state: 'input-available' }, false)).toBe('too-big');
});

it('treats a failed call as building while the AI may still retry, then as too big', () => {
  expect(appPartStatus({ state: 'output-error' }, true)).toBe('building');
  expect(appPartStatus({ state: 'output-error' }, false)).toBe('too-big');
});

it('hides an earlier failed try once a later try in the same answer works or is building', () => {
  const failed = { type: 'tool-create_app', state: 'output-error' };
  const ok = { type: 'tool-create_app', state: 'output-available', output: { ok: true } };
  const building = { type: 'tool-create_app', state: 'input-streaming' };
  expect(appPartStatuses([failed, ok], false)).toEqual(['hidden', 'done']);
  expect(appPartStatuses([failed, building], true)).toEqual(['hidden', 'building']);
  expect(appPartStatuses([failed], false)).toEqual(['too-big']);
  expect(appPartStatuses([ok, failed], false)).toEqual(['done', 'too-big']);
});

it('hides a call whose check failed (the AI fixes it) and shows a finished one', () => {
  expect(appPartStatus({ state: 'output-available', output: { ok: false } }, false)).toBe('hidden');
  expect(appPartStatus({ state: 'output-available', output: { ok: true } }, false)).toBe('done');
});
