'use client';

import type { UIMessage } from 'ai';
import { useEffect, useState } from 'react';
import { Chat } from '@/components/Chat';
import { Sidebar } from '@/components/Sidebar';
import { stripFilesForStorage } from '@/lib/files/storage';
import { deleteChat, listChats, loadChat, saveChat, titleFrom, type StoredChat } from '@/lib/chat-store';

const newId = () => crypto.randomUUID();

export default function Home() {
  const [chats, setChats] = useState<StoredChat[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [initialMessages, setInitialMessages] = useState<UIMessage[]>([]);

  // localStorage only exists in the browser, so load after mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
    setChats(listChats());
    setActiveId(newId());
  }, []);

  function openChat(id: string) {
    setInitialMessages(loadChat(id)?.messages ?? []);
    setActiveId(id);
  }

  function startNew() {
    setInitialMessages([]);
    setActiveId(newId());
  }

  function save(id: string, messages: UIMessage[]) {
    try {
      // File data can be megabytes: keep only the chip (name/type), not the content.
      saveChat({ id, title: titleFrom(messages), updatedAt: Date.now(), messages: stripFilesForStorage(messages) });
    } catch (err) {
      console.error('Could not save chat (storage full?)', err);
    }
    setChats(listChats());
  }

  function remove(id: string) {
    deleteChat(id);
    setChats(listChats());
    if (id === activeId) startNew();
  }

  return (
    <main className="flex h-screen">
      <Sidebar chats={chats} activeId={activeId} onSelect={openChat} onNew={startNew} onDelete={remove} />
      {activeId && <Chat key={activeId} id={activeId} initialMessages={initialMessages} onSave={save} />}
    </main>
  );
}
