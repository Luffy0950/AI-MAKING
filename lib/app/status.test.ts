import { it, expect } from 'vitest';
import { APP_FAILED, appPartStatus, appPartStatuses } from './status';

it('shows building only while the answer is still coming', () => {
  expect(appPartStatus({ state: 'input-streaming' }, true)).toBe('building');
  expect(appPartStatus({ state: 'input-available' }, true)).toBe('building');
});

it('treats a call left unfinished after the answer ended as failed', () => {
  expect(appPartStatus({ state: 'input-streaming' }, false)).toBe('failed');
  expect(appPartStatus({ state: 'input-available' }, false)).toBe('failed');
});

it('treats an error as building while the AI may still retry, then as failed', () => {
  expect(appPartStatus({ state: 'output-error' }, true)).toBe('building');
  expect(appPartStatus({ state: 'output-error' }, false)).toBe('failed');
});

it('treats a check that found problems the same way: building while live, failed once the answer ends', () => {
  expect(appPartStatus({ state: 'output-available', output: { ok: false } }, true)).toBe('building');
  expect(appPartStatus({ state: 'output-available', output: { ok: false } }, false)).toBe('failed');
});

it('shows a finished app', () => {
  expect(appPartStatus({ state: 'output-available', output: { ok: true } }, false)).toBe('done');
});

it('hides an earlier failed try once a later try in the same answer works or is building', () => {
  const failed = { state: 'output-error' };
  const problems = { state: 'output-available', output: { ok: false } };
  const ok = { state: 'output-available', output: { ok: true } };
  const building = { state: 'input-streaming' };
  expect(appPartStatuses([failed, ok], false)).toEqual(['hidden', 'done']);
  expect(appPartStatuses([problems, ok], false)).toEqual(['hidden', 'done']);
  expect(appPartStatuses([failed, building], true)).toEqual(['hidden', 'building']);
  expect(appPartStatuses([problems, problems], true)).toEqual(['hidden', 'building']);
  expect(appPartStatuses([failed], false)).toEqual(['failed']);
  expect(appPartStatuses([ok, failed], false)).toEqual(['done', 'failed']);
});

it('uses a failure message that does not blame the size', () => {
  expect(APP_FAILED).toBe("B-AI couldn't finish this app. Ask again, maybe for a simpler version.");
});
