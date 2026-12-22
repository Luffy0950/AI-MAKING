import { expect, it } from 'vitest';
import type { UIMessage } from 'ai';
import { dropOlderFileData, stripFilesForStorage } from './storage';

const file = (name: string, url = 'data:text/plain;base64,aGk='): UIMessage['parts'][number] => ({
  type: 'file', mediaType: 'text/plain', filename: name, url,
});
const msg = (id: string, role: UIMessage['role'], parts: UIMessage['parts']): UIMessage => ({ id, role, parts });

it('strips every file for storage', () => {
  const out = stripFilesForStorage([msg('1', 'user', [file('a.txt')])]);
  expect(out[0].parts[0]).toMatchObject({ type: 'file', url: '' });
});

it('keeps only the newest attachment data in a chat request, so it fits the upload limit', () => {
  const messages = [
    msg('1', 'user', [file('old.txt'), { type: 'text', text: 'read this' }]),
    msg('2', 'assistant', [{ type: 'text', text: 'ok' }]),
    msg('3', 'user', [file('new.txt')]),
    msg('4', 'assistant', [{ type: 'text', text: 'ok' }]),
    msg('5', 'user', [{ type: 'text', text: 'and now?' }]),
  ];
  const out = dropOlderFileData(messages);
  expect(out[0].parts[0]).toMatchObject({ filename: 'old.txt', url: '' });
  expect(out[0].parts[1]).toEqual({ type: 'text', text: 'read this' });
  expect(out[2].parts[0]).toMatchObject({ filename: 'new.txt', url: 'data:text/plain;base64,aGk=' });
  expect(out[4]).toBe(messages[4]);
  expect(messages[0].parts[0]).toMatchObject({ url: 'data:text/plain;base64,aGk=' }); // original untouched
});

it('leaves a chat without files as it is', () => {
  const messages = [msg('1', 'user', [{ type: 'text', text: 'hi' }])];
  expect(dropOlderFileData(messages)).toEqual(messages);
});
