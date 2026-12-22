import { it, expect } from 'vitest';
import type { UIMessage } from 'ai';
import { OMITTED_CODE, trimOldAppCode } from './trim-history';

const app = (id: string, title: string, code: string, revises?: string) =>
  ({
    type: 'tool-create_app',
    toolCallId: id,
    state: 'output-available',
    input: { title, revises, language: 'python', filename: 'a.py', code, summary: 'adds numbers' },
    output: { ok: true },
  }) as unknown as UIMessage['parts'][number];

const asst = (...parts: UIMessage['parts']): UIMessage => ({ id: Math.random().toString(), role: 'assistant', parts });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const inputOf = (m: UIMessage, i = 0) => (m.parts[i] as any).input;

it('keeps only the latest version of an app in full', async () => {
  const out = trimOldAppCode([asst(app('a', 'Calc', 'v1 code')), asst(app('b', 'Calc (blue)', 'v2 code', 'Calc'))]);
  expect(inputOf(out[0]).code).toBe(OMITTED_CODE);
  expect(inputOf(out[0]).title).toBe('Calc');
  expect(inputOf(out[0]).language).toBe('python');
  expect(inputOf(out[0]).summary).toBe('adds numbers');
  expect(inputOf(out[1]).code).toBe('v2 code');
});

it('keeps the code of different apps', async () => {
  const out = trimOldAppCode([asst(app('a', 'Calc', 'calc code')), asst(app('b', 'Todo', 'todo code'))]);
  expect(inputOf(out[0]).code).toBe('calc code');
  expect(inputOf(out[1]).code).toBe('todo code');
});

it('does not change the messages it was given', async () => {
  const messages = [asst(app('a', 'Calc', 'v1 code')), asst(app('b', 'Calc', 'v2 code'))];
  const before = structuredClone(messages);
  trimOldAppCode(messages);
  expect(messages).toEqual(before);
});

it('leaves messages without apps alone', async () => {
  const messages: UIMessage[] = [{ id: 'u', role: 'user', parts: [{ type: 'text', text: 'hi' }] }];
  expect(trimOldAppCode(messages)).toEqual(messages);
});

it('uses the exact omitted marker', async () => {
  expect(OMITTED_CODE).toBe('[older version, code omitted]');
});
