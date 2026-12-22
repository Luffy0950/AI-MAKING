import type { UIMessage } from 'ai';
import type { Role, User } from '@/lib/db/users';
import type { ChatSummary } from '@/lib/db/chats';
import type { StoredChat } from '@/lib/chat-store';
import type { Rating } from '@/lib/db/feedback';

export class SignedOutError extends Error {
  constructor() {
    super('Please sign in.');
  }
}

export class MustChangePasswordError extends Error {
  constructor() {
    super('You need to choose a new password first.');
  }
}

async function call(path: string, init: RequestInit = {}, opts: { guard?: boolean } = {}): Promise<Response> {
  const headers = init.body ? { 'Content-Type': 'application/json' } : undefined;
  const res = await fetch(path, { ...init, headers, credentials: 'same-origin' });
  if (opts.guard !== false) {
    if (res.status === 401) throw new SignedOutError();
    if (res.status === 403) {
      const body = await res.clone().json().catch(() => ({}));
      if ((body as { error?: string }).error === 'must_change_password') throw new MustChangePasswordError();
    }
  }
  return res;
}

async function failIfBad(res: Response): Promise<void> {
  if (res.ok) return;
  const body = await res.json().catch(() => ({}));
  throw new Error((body as { error?: string }).error || 'Something went wrong. Please try again.');
}

export async function fetchMe(): Promise<User> {
  const res = await call('/api/auth/me');
  await failIfBad(res);
  return ((await res.json()) as { user: User }).user;
}

export async function fetchChats(): Promise<ChatSummary[]> {
  const res = await call('/api/chats');
  await failIfBad(res);
  return ((await res.json()) as { chats: ChatSummary[] }).chats;
}

export async function fetchChat(id: string): Promise<StoredChat | null> {
  const res = await call(`/api/chats/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  await failIfBad(res);
  return ((await res.json()) as { chat: StoredChat }).chat;
}

export async function putChat(id: string, messages: UIMessage[]): Promise<void> {
  const res = await call(`/api/chats/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ messages }) });
  await failIfBad(res);
}

export async function removeChat(id: string): Promise<void> {
  const res = await call(`/api/chats/${encodeURIComponent(id)}`, { method: 'DELETE' });
  await failIfBad(res);
}

export async function signIn(username: string, password: string): Promise<User> {
  const res = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }, { guard: false });
  await failIfBad(res);
  return ((await res.json()) as { user: User }).user;
}

export async function signOut(): Promise<void> {
  await call('/api/auth/logout', { method: 'POST' }, { guard: false });
}

export async function changePassword(current: string, next: string): Promise<void> {
  const res = await call('/api/auth/password', { method: 'POST', body: JSON.stringify({ current, next }) }, { guard: false });
  await failIfBad(res);
}

export async function fetchUsers(): Promise<User[]> {
  const res = await call('/api/admin/users');
  await failIfBad(res);
  return ((await res.json()) as { users: User[] }).users;
}

export async function addUser(input: { username: string; displayName: string; role: Role }): Promise<{ user: User; password: string }> {
  const res = await call('/api/admin/users', { method: 'POST', body: JSON.stringify(input) });
  await failIfBad(res);
  return (await res.json()) as { user: User; password: string };
}

export async function updateUser(
  id: string,
  action: 'reset' | 'disable' | 'enable' | 'role',
  role?: Role,
): Promise<{ user: User; password?: string }> {
  const res = await call(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ action, role }) });
  await failIfBad(res);
  return (await res.json()) as { user: User; password?: string };
}

export async function fetchRatings(chatId: string): Promise<Record<string, Rating>> {
  const res = await call(`/api/feedback?chatId=${encodeURIComponent(chatId)}`);
  await failIfBad(res);
  return ((await res.json()) as { ratings: Record<string, Rating> }).ratings;
}

export async function rateAnswer(chatId: string, messageId: string, rating: Rating | null): Promise<void> {
  const res = await call('/api/feedback', { method: 'POST', body: JSON.stringify({ chatId, messageId, rating }) });
  await failIfBad(res);
}
