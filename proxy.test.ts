// @vitest-environment node
import { it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy, config } from './proxy';

const req = (path: string, signedIn = false) =>
  new NextRequest(new URL(path, 'http://b-ai.test'), { headers: signedIn ? { cookie: 'b-ai-session=x' } : {} });

it('sends signed-out visitors to the welcome page', () => {
  const res = proxy(req('/'));
  expect(res.status).toBe(307);
  expect(res.headers.get('location')).toBe('http://b-ai.test/welcome');
});

it('lets anyone open the welcome and sign-in pages', () => {
  expect(proxy(req('/welcome')).headers.get('location')).toBeNull();
  expect(proxy(req('/login')).headers.get('location')).toBeNull();
});

it('answers signed-out API calls with 401 and lets signed-in visitors through', async () => {
  const api = proxy(req('/api/chats'));
  expect(api.status).toBe(401);
  expect(proxy(req('/', true)).headers.get('location')).toBeNull();
});

it('leaves the welcome pictures in /art outside the redirect', () => {
  const pattern = new RegExp(`^${config.matcher[0]}$`);
  expect(pattern.test('/art/laptop.webp')).toBe(false);
  expect(pattern.test('/welcome')).toBe(true);
});
