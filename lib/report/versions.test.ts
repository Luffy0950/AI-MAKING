import { it, expect } from 'vitest';
import type { UIMessage } from 'ai';
import { reportVersions } from './versions';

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
