'use client';

import type { UIMessage } from 'ai';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Chat } from '@/components/Chat';
import { ImportLocalChats } from '@/components/ImportLocalChats';
import { Sidebar } from '@/components/Sidebar';
import { stripFilesForStorage } from '@/lib/files/storage';
import {
  MustChangePasswordError,
  SignedOutError,
  fetchChat,
  fetchChats,
  fetchMe,
  putChat,
  removeChat,
  signOut,
} from '@/lib/chats-client';
import type { ChatSummary } from '@/lib/db/chats';
import { newId } from '@/lib/id';
import type { User } from '@/lib/db/users';

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [initialMessages, setInitialMessages] = useState<UIMessage[]>([]);
  const [notice, setNotice] = useState('');

  // Send the person to the right screen when the session is gone or the password must change.
  const handleAuth = useCallback(
    (err: unknown): boolean => {
      if (err instanceof SignedOutError) router.replace('/login');
      else if (err instanceof MustChangePasswordError) router.replace('/change-password');
      else return false;
      return true;
    },
    [router],
  );

  const start = useCallback(async () => {
    setNotice('');
    try {
      const me = await fetchMe();
      setUser(me);
      setActiveId((id) => id || newId());
      setChats(await fetchChats());
    } catch (err) {
      if (!handleAuth(err)) setNotice(err instanceof Error ? err.message : 'Could not load your chats.');
    }
  }, [handleAuth]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time load of the account and chats after mount
    void start();
  }, [start]);

  async function refresh() {
    try {
      setChats(await fetchChats());
    } catch (err) {
      if (!handleAuth(err)) setNotice(err instanceof Error ? err.message : 'Could not load your chats.');
    }
  }

  async function openChat(id: string) {
    try {
      const chat = await fetchChat(id);
      setInitialMessages(chat?.messages ?? []);
      setActiveId(id);
    } catch (err) {
      if (!handleAuth(err)) setNotice(err instanceof Error ? err.message : 'Could not open that chat.');
    }
  }

  function startNew() {
    setInitialMessages([]);
    setActiveId(newId());
  }

  async function save(id: string, messages: UIMessage[]) {
    try {
      // File data can be megabytes: keep only the chip (name/type), not the content.
      await putChat(id, stripFilesForStorage(messages));
      setNotice('');
      await refresh();
    } catch (err) {
      if (!handleAuth(err)) setNotice(err instanceof Error ? err.message : 'Could not save this chat.');
    }
  }

  async function remove(id: string) {
    try {
      await removeChat(id);
      await refresh();
      if (id === activeId) startNew();
    } catch (err) {
      if (!handleAuth(err)) setNotice(err instanceof Error ? err.message : 'Could not delete that chat.');
    }
  }

  async function handleSignOut() {
    await signOut().catch(() => {});
    router.replace('/login');
  }

  if (!user && notice) {
    return (
      <main className="flex h-screen flex-col items-center justify-center gap-3 text-sm">
        <p role="alert" className="text-red-600">
          {notice}
        </p>
        <button type="button" onClick={() => void start()} className="rounded-lg border border-zinc-300 px-3 py-2 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900">
          Try again
        </button>
      </main>
    );
  }
  if (!user) return <main className="flex h-screen items-center justify-center text-sm text-zinc-500">Loading…</main>;

  return (
    <main className="flex h-screen">
      <Sidebar
        chats={chats}
        user={user}
        activeId={activeId}
        onSelect={openChat}
        onNew={startNew}
        onDelete={remove}
        onSignOut={handleSignOut}
        banner={<ImportLocalChats save={(c) => putChat(c.id, stripFilesForStorage(c.messages))} onMoved={refresh} />}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        {notice && (
          <div role="alert" className="flex items-center gap-2 bg-red-50 px-4 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            <span className="flex-1">{notice}</span>
            <button type="button" onClick={() => setNotice('')} aria-label="Dismiss" className="px-1">
              ×
            </button>
          </div>
        )}
        {activeId && <Chat key={activeId} id={activeId} initialMessages={initialMessages} onSave={save} userName={user.displayName} />}
      </div>
    </main>
  );
}
