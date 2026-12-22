import type { UIMessage } from 'ai';
import { requireUser } from '@/lib/auth/guard';
import { getDb } from '@/lib/db/connection';
import { deleteChat, loadChat, saveChat } from '@/lib/db/chats';

// Under Vercel's 4.5 MB request limit, so the person sees this message instead of a bare error.
const MAX_BYTES = 4 * 1024 * 1024;
const NOT_FOUND = { error: 'Chat not found.' };
type Ctx = { params: Promise<{ id: string }> };

function isMessages(value: unknown): value is UIMessage[] {
  return (
    Array.isArray(value) &&
    value.every((m) => {
      if (!m || typeof m !== 'object') return false;
      const x = m as Record<string, unknown>;
      return (
        typeof x.id === 'string' &&
        (x.role === 'user' || x.role === 'assistant' || x.role === 'system') &&
        Array.isArray(x.parts)
      );
    })
  );
}

export async function GET(req: Request, { params }: Ctx) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const chat = await loadChat(await getDb(), auth.id, id);
  if (!chat) return Response.json(NOT_FOUND, { status: 404 });
  return Response.json({ chat });
}

export async function PUT(req: Request, { params }: Ctx) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_BYTES) {
    return Response.json({ error: 'This chat is too big to save (over 4 MB). Start a new chat.' }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: 'Invalid chat.' }, { status: 400 });
  }
  const messages = (body as { messages?: unknown } | null)?.messages;
  if (!isMessages(messages)) return Response.json({ error: 'Invalid chat.' }, { status: 400 });
  if ((await saveChat(await getDb(), auth.id, { id, messages })) === 'not_found') {
    return Response.json(NOT_FOUND, { status: 404 });
  }
  return Response.json({ ok: true });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { id } = await params;
  if (!(await deleteChat(await getDb(), auth.id, id))) return Response.json(NOT_FOUND, { status: 404 });
  return Response.json({ ok: true });
}
