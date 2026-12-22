'use client';

import { useEffect, useState } from 'react';
import type { StoredChat } from '@/lib/chat-store';
import { dismissImport, importLocalChats, pendingLocalChats } from '@/lib/import-local';

type Props = {
  save: (c: StoredChat) => Promise<void>;
  onMoved: () => void | Promise<void>;
};

export function ImportLocalChats({ save, onMoved }: Props) {
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
    setCount(pendingLocalChats().length);
  }, []);

  async function move() {
    setBusy(true);
    try {
      const { moved, failed } = await importLocalChats(save);
      setCount(pendingLocalChats().length);
      setMessage(
        failed === 0
          ? `Moved ${moved} ${moved === 1 ? 'chat' : 'chats'}.`
          : `Moved ${moved}; ${failed} could not be moved. Try again.`,
      );
      await onMoved();
    } finally {
      setBusy(false);
    }
  }

  function notNow() {
    dismissImport();
    setCount(0);
    setMessage('');
  }

  if (count === 0 && !message) return null;

  return (
    <div className="mx-3 mb-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm dark:border-blue-900 dark:bg-blue-950">
      {count > 0 && (
        <>
          <p>
            Move {count} {count === 1 ? 'chat' : 'chats'} saved in this browser into your account
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => void move()}
              disabled={busy}
              className="rounded-md bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? 'Moving…' : 'Move them'}
            </button>
            <button
              type="button"
              onClick={notNow}
              disabled={busy}
              className="rounded-md border border-zinc-300 px-3 py-1 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Not now
            </button>
          </div>
        </>
      )}
      {message && (
        <p role="status" className={count > 0 ? 'mt-2' : ''}>
          {message}
        </p>
      )}
    </div>
  );
}
