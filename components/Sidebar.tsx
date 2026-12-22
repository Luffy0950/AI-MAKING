'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ChatSummary } from '@/lib/db/chats';
import type { User } from '@/lib/db/users';
import { LogOutIcon, MoreVerticalIcon, PlusIcon, TrashIcon, UsersIcon, Wordmark } from './icons';

type Props = {
  chats: ChatSummary[];
  user: User;
  onSignOut: () => void;
  activeId: string;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  banner?: ReactNode;
};

export function Sidebar({ chats, user, activeId, onSelect, onNew, onDelete, onSignOut, banner }: Props) {
  return (
    <aside className="flex w-56 shrink-0 flex-col bg-[#dfe4ea] text-black dark:bg-slate-900 dark:text-slate-100">
      <div className="pt-6 text-center text-[2.1rem] leading-none">
        <Wordmark />
      </div>
      <button
        type="button"
        onClick={onNew}
        className="mx-auto mt-7 mb-4 flex min-h-11 items-center gap-6 rounded-xl px-5 text-lg font-bold tracking-wide transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <PlusIcon size={16} strokeWidth={3} />
        NEW
      </button>
      {banner}
      <nav aria-label="Chats" className="flex-1 overflow-y-auto px-3 pb-3">
        {chats.map((c) => (
          <div
            key={c.id}
            className={`group flex items-center rounded-lg text-sm transition-colors ${
              c.id === activeId ? 'bg-white/80 font-semibold dark:bg-slate-800' : 'hover:bg-white/50 dark:hover:bg-slate-800/60'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelect(c.id)}
              className="min-w-0 flex-1 truncate px-3 py-2 text-left"
              title={c.title}
              aria-current={c.id === activeId ? 'true' : undefined}
            >
              {c.title}
            </button>
            <button
              type="button"
              onClick={() => onDelete(c.id)}
              aria-label={`Delete chat ${c.title}`}
              className="mr-1 grid size-8 shrink-0 place-items-center rounded-md text-slate-500 opacity-0 transition group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 focus:opacity-100"
            >
              <TrashIcon size={15} />
            </button>
          </div>
        ))}
      </nav>
      <UserRow user={user} onSignOut={onSignOut} />
    </aside>
  );
}

function UserRow({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={boxRef} className="relative flex h-[70px] items-center gap-2 bg-[#d3d9e1] pr-1 pl-3 dark:bg-slate-800">
      <span className="min-w-0 flex-1 truncate text-lg font-bold uppercase" title={user.displayName}>
        {user.displayName.trim().split(/\s+/)[0]}
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid h-12 w-9 place-items-center rounded-lg text-black transition hover:bg-black/5 dark:text-slate-100"
      >
        <MoreVerticalIcon size={30} strokeWidth={4.5} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-2 bottom-full mb-2 w-48 overflow-hidden rounded-xl bg-white p-1 text-sm shadow-xl ring-1 ring-slate-900/10 dark:bg-slate-800"
        >
          {user.role === 'admin' && (
            <a role="menuitem" href="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-700">
              <UsersIcon size={16} className="text-slate-500" />
              Accounts
            </a>
          )}
          <button
            role="menuitem"
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <LogOutIcon size={16} className="text-slate-500" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
