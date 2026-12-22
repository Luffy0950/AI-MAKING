import type { ReactNode } from 'react';
import type { ChatSummary } from '@/lib/db/chats';
import type { User } from '@/lib/db/users';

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
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="px-4 pt-4 text-lg font-bold tracking-tight">
        B<span className="text-blue-600">-AI</span>
      </div>
      <button
        type="button"
        onClick={onNew}
        className="m-3 rounded-lg border border-zinc-300 px-3 py-2 text-left text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
      >
        + New chat
      </button>
      {banner}
      <nav className="flex-1 overflow-y-auto px-2 pb-3">
        {chats.length === 0 && <p className="px-2 text-sm text-zinc-500">No chats yet.</p>}
        {chats.map((c) => (
          <div
            key={c.id}
            className={`group flex items-center rounded-md text-sm ${
              c.id === activeId ? 'bg-zinc-200 dark:bg-zinc-800' : 'hover:bg-zinc-100 dark:hover:bg-zinc-900'
            }`}
          >
            <button type="button" onClick={() => onSelect(c.id)} className="flex-1 truncate px-2 py-1.5 text-left" title={c.title}>
              {c.title}
            </button>
            <button
              type="button"
              onClick={() => onDelete(c.id)}
              aria-label={`Delete chat ${c.title}`}
              className="px-2 text-zinc-400 opacity-0 hover:text-red-500 group-hover:opacity-100 focus:opacity-100"
            >
              ×
            </button>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-2 border-t border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800">
        <span className="flex-1 truncate font-medium" title={user.displayName}>
          {user.displayName}
        </span>
        {user.role === 'admin' && (
          <a href="/admin" className="text-blue-600 hover:underline">
            Accounts
          </a>
        )}
        <button type="button" onClick={onSignOut} className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
          Sign out
        </button>
      </div>
    </aside>
  );
}
