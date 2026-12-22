import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MustChangePasswordError,
  SignedOutError,
  addUser,
  fetchUsers,
  updateUser,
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

  it('addUser returns the user and starting password from a 201', async () => {
    reply(201, { user: { id: 'u1', username: 'ana' }, password: 'abc-123' });
    const out = await addUser({ username: 'ana', displayName: 'Ana', role: 'user' });
    expect(out.password).toBe('abc-123');
    expect(out.user.id).toBe('u1');
  });

  it('updateUser throws the server message on a 400', async () => {
    reply(400, { error: 'You can’t do that to your own account.' });
    await expect(updateUser('u1', 'disable')).rejects.toThrow('You can’t do that to your own account.');
  });

  it('fetchUsers throws Admins only. on a 403', async () => {
    reply(403, { error: 'Admins only.' });
    await expect(fetchUsers()).rejects.toThrow('Admins only.');
  });

  it('sends the session cookie', async () => {
    reply(200, { chats: [] });
    await fetchChats();
    expect(vi.mocked(fetch).mock.calls[0][1]).toMatchObject({ credentials: 'same-origin' });
  });
});
