'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ChatSummary } from '@/lib/db/chats';
import type { User } from '@/lib/db/users';
import { initials } from '@/lib/starters';
import { ChatIcon, LogOutIcon, MoreVerticalIcon, NewChatIcon, TrashIcon, UsersIcon, Wordmark } from './icons';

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

// Press feedback shared by the sidebar buttons; no movement for people who turn motion off.
const press = 'transition duration-150 active:scale-[0.97] motion-reduce:transform-none';
const ring = 'outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-deep';

export function Sidebar({ chats, user, activeId, onSelect, onNew, onDelete, onSignOut, banner }: Props) {
  return (
    <aside className="flex w-64 shrink-0 flex-col bg-paper-deep text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <div className="px-5 pt-6 pb-5 text-center text-[2rem] leading-none">
        <Wordmark />
      </div>
      <div className="px-3">
        <button
          type="button"
          onClick={onNew}
          className={`flex min-h-12 w-full items-center gap-3 rounded-2xl bg-white px-4 text-[15px] font-semibold text-slate-900 shadow-sm ring-1 ring-slate-900/5 hover:bg-blue-50 hover:text-blue-700 hover:shadow-md dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 ${press} ${ring}`}
        >
          <NewChatIcon size={19} />
          New chat
        </button>
      </div>
      {banner}
      <p className="mt-6 mb-1.5 px-5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">Recent</p>
      <nav aria-label="Chats" className="flex-1 overflow-y-auto px-3 pb-3">
        {chats.length === 0 && <p className="px-2 py-2 text-sm text-slate-500">No chats yet. Ask something to start one.</p>}
        <ul className="space-y-0.5">
          {chats.map((c) => {
            const active = c.id === activeId;
            return (
              <li
                key={c.id}
                className={`group relative flex items-center rounded-xl transition-colors duration-150 ${
                  active
                    ? 'bg-white font-semibold text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-700 hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60'
                }`}
              >
                {active && <span aria-hidden="true" className="absolute top-2 bottom-2 left-0 w-1 rounded-full bg-duck" />}
                <button
                  type="button"
                  onClick={() => onSelect(c.id)}
                  className={`flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl py-2 pr-3 pl-3 text-left text-[15px] group-focus-within:pr-11 group-hover:pr-11 [@media(hover:none)]:pr-11 ${ring}`}
                  title={c.title}
                  aria-current={active ? 'page' : undefined}
                >
                  <ChatIcon size={17} className={active ? 'shrink-0 text-blue-600' : 'shrink-0 text-slate-400'} />
                  <span className="truncate">{c.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(c.id)}
                  aria-label={`Delete chat ${c.title}`}
                  title="Delete chat"
                  className={`absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 ${press} ${ring}`}
                >
                  <TrashIcon size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <UserRow user={user} onSignOut={onSignOut} />
    </aside>
  );
}

function UserRow({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const firstName = user.displayName.trim().split(/\s+/)[0] || user.username;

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
    <div ref={boxRef} className="relative border-t border-slate-900/5 bg-paper-line p-2 dark:border-white/5 dark:bg-slate-800">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-white/50 dark:hover:bg-slate-700 ${open ? 'bg-white/60 dark:bg-slate-700' : ''} ${press} ${ring}`}
      >
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-b from-brand-light to-brand-dark text-sm font-bold text-white shadow-sm"
        >
          {initials(user.displayName || user.username)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold" title={user.displayName}>
            {firstName}
          </span>
          <span className="block text-xs text-slate-600 dark:text-slate-400">{user.role === 'admin' ? 'Admin' : 'Member'}</span>
        </span>
        <MoreVerticalIcon size={20} strokeWidth={3} className="shrink-0 text-slate-600 dark:text-slate-300" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-2 bottom-full left-2 mb-2 overflow-hidden rounded-2xl bg-white p-1.5 text-[15px] shadow-xl ring-1 ring-slate-900/10 dark:bg-slate-800"
        >
          {user.role === 'admin' && (
            <a role="menuitem" href="/admin" className="flex min-h-11 items-center gap-3 rounded-xl px-3 hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none dark:hover:bg-slate-700">
              <UsersIcon size={18} className="text-slate-500" />
              Accounts
            </a>
          )}
          <button
            role="menuitem"
            type="button"
            onClick={onSignOut}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-red-600 hover:bg-red-50 focus-visible:bg-red-50 focus-visible:outline-none dark:text-red-400 dark:hover:bg-red-950"
          >
            <LogOutIcon size={18} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
