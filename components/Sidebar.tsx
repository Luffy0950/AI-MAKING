'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ChatSummary } from '@/lib/db/chats';
import type { User } from '@/lib/db/users';
import { ChatIcon, LogOutIcon, MoreVerticalIcon, PlusIcon, TrashIcon, UsersIcon, Wordmark } from './icons';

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
    <aside className="flex w-64 shrink-0 flex-col bg-[#eef1f6] dark:bg-slate-900">
      <div className="px-5 pt-5 text-3xl leading-none">
        <Wordmark />
      </div>
      <button
        type="button"
        onClick={onNew}
        className="mx-3 mt-5 mb-3 flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-900/5 transition hover:shadow-md hover:ring-blue-500/30 focus-visible:outline-2 focus-visible:outline-blue-600 dark:bg-slate-800 dark:text-slate-100"
      >
        <span className="grid size-6 place-items-center rounded-lg bg-blue-600 text-white">
          <PlusIcon size={16} />
        </span>
        New chat
      </button>
      {banner}
      <nav aria-label="Chats" className="flex-1 overflow-y-auto px-2 pb-3">
        {chats.length > 0 && <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Recent</p>}
        {chats.length === 0 && <p className="px-3 py-2 text-sm text-slate-500">No chats yet.</p>}
        {chats.map((c) => (
          <div
            key={c.id}
            className={`group flex items-center rounded-lg text-sm transition-colors ${
              c.id === activeId
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-700 hover:bg-white/60 dark:text-slate-300 dark:hover:bg-slate-800/60'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelect(c.id)}
              className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left"
              title={c.title}
              aria-current={c.id === activeId ? 'true' : undefined}
            >
              <ChatIcon size={16} className="shrink-0 text-slate-400" />
              <span className="truncate">{c.title}</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(c.id)}
              aria-label={`Delete chat ${c.title}`}
              className="mr-1 grid size-8 shrink-0 place-items-center rounded-md text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 focus:opacity-100"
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
    <div ref={boxRef} className="relative m-3 flex items-center gap-3 rounded-xl bg-white/70 p-2 pl-3 dark:bg-slate-800/70">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-sm font-bold text-white">
        {user.displayName.trim().charAt(0).toUpperCase() || '?'}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold" title={user.displayName}>
        {user.displayName}
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-700"
      >
        <MoreVerticalIcon size={18} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 bottom-full mb-2 w-48 overflow-hidden rounded-xl bg-white p-1 text-sm shadow-xl ring-1 ring-slate-900/10 dark:bg-slate-800"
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
