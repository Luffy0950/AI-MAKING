import { it, expect } from 'vitest';
import type { UIMessage } from 'ai';
import { appVersions, chainVersions, latestAppId, reportVersions } from './versions';

const report = (id: string, title: string, revises?: string, state = 'output-available') =>
  ({
    type: 'tool-create_report',
    toolCallId: id,
    state,
    input: { title, revises, sections: [] },
    output: { ok: true },
  }) as unknown as UIMessage['parts'][number];

const asst = (...parts: UIMessage['parts']): UIMessage => ({ id: Math.random().toString(), role: 'assistant', parts });

it('counts versions per report, not per chat', () => {
  const messages = [
    asst(report('a', 'Weekly')),
    asst(report('b', 'Weekly (shorter)', 'Weekly')),
    asst(report('c', 'Incident')),
    asst(report('d', 'Weekly', 'Weekly')),
  ];
  const v = reportVersions(messages);
  expect(v.get('a')).toBe(1);
  expect(v.get('b')).toBe(2);
  expect(v.get('c')).toBe(1);
  expect(v.get('d')).toBe(3);
});

it('ignores reports that are not finished', () => {
  const v = reportVersions([asst(report('a', 'Weekly', undefined, 'input-available')), asst(report('b', 'Weekly'))]);
  expect(v.has('a')).toBe(false);
  expect(v.get('b')).toBe(1);
});

it('ignores reports whose outline check failed', () => {
  const bad = { ...(report('x', 'Weekly') as object), output: { ok: false, problems: ['p'] } } as unknown as UIMessage['parts'][number];
  const v = reportVersions([asst(bad), asst(report('y', 'Weekly'))]);
  expect(v.has('x')).toBe(false);
  expect(v.get('y')).toBe(1);
});

const app = (id: string, title: string, revises?: string, state = 'output-available') =>
  ({
    type: 'tool-create_app',
    toolCallId: id,
    state,
    input: { title, revises, language: 'html', filename: 'a.html', code: 'x', summary: 's' },
    output: { ok: true },
  }) as unknown as UIMessage['parts'][number];

it('counts app versions per app', () => {
  const v = appVersions([asst(app('a', 'Calc')), asst(app('b', 'Calc (blue)', 'Calc')), asst(app('c', 'Todo'))]);
  expect(v.get('a')).toBe(1);
  expect(v.get('b')).toBe(2);
  expect(v.get('c')).toBe(1);
});

it('keeps reports and apps with the same title in separate chains', () => {
  const messages = [asst(report('r', 'Calc')), asst(app('a', 'Calc'))];
  expect(reportVersions(messages).get('r')).toBe(1);
  expect(reportVersions(messages).has('a')).toBe(false);
  expect(appVersions(messages).get('a')).toBe(1);
});

it('gives both versions of one app the same chain number', () => {
  const c = chainVersions([asst(app('a', 'Calc')), asst(app('b', 'Calc (blue)', 'Calc')), asst(app('c', 'Todo'))], 'tool-create_app');
  expect(c.get('a')!.chain).toBe(c.get('b')!.chain);
  expect(c.get('c')!.chain).not.toBe(c.get('a')!.chain);
});

it('finds the newest finished app in the chat', () => {
  expect(latestAppId([asst(app('a', 'Calc')), asst(report('r', 'Weekly')), asst(app('b', 'Todo')), asst(app('c', 'X', undefined, 'input-streaming'))])).toBe('b');
  expect(latestAppId([asst(report('r', 'Weekly'))])).toBeUndefined();
});
