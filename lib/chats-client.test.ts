import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MustChangePasswordError,
  SignedOutError,
  fetchChat,
  fetchChats,
  putChat,
  signIn,
} from './chats-client';

function reply(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
}

afterEach(() => vi.unstubAllGlobals());

describe('chats-client', () => {
  it('turns a 401 into SignedOutError', async () => {
    reply(401, { error: 'Please sign in.' });
    await expect(fetchChats()).rejects.toBeInstanceOf(SignedOutError);
  });

  it('turns a 403 must_change_password into MustChangePasswordError', async () => {
    reply(403, { error: 'must_change_password' });
    await expect(fetchChats()).rejects.toBeInstanceOf(MustChangePasswordError);
  });

  it('returns null for a missing chat', async () => {
    reply(404, { error: 'Not found.' });
    await expect(fetchChat('x')).resolves.toBeNull();
  });

  it('throws the server message when a save is too large', async () => {
    reply(413, { error: 'This chat is too large to save.' });
    await expect(putChat('x', [])).rejects.toThrow('This chat is too large to save.');
  });

  it('throws the server message on a wrong sign-in', async () => {
    reply(401, { error: 'Wrong username or password.' });
    await expect(signIn('a', 'b')).rejects.toThrow('Wrong username or password.');
  });

  it('sends the session cookie', async () => {
    reply(200, { chats: [] });
    await fetchChats();
    expect(vi.mocked(fetch).mock.calls[0][1]).toMatchObject({ credentials: 'same-origin' });
  });
});
