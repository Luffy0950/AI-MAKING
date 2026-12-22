'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UsagePanel } from './UsagePanel';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  MustChangePasswordError,
  SignedOutError,
  addUser,
  fetchMe,
  fetchUsers,
  updateUser,
} from '@/lib/chats-client';
import type { Role, User } from '@/lib/db/users';

const field = 'rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700';
const smallBtn =
  'rounded-md disabled:opacity-50 border border-zinc-300 px-2 py-1 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900';

export default function AdminPage() {
  const router = useRouter();
  const [me, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [adminsOnly, setAdminsOnly] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<Role>('user');
  const [busy, setBusy] = useState(false);
  const [given, setGiven] = useState<{ name: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [acting, setActing] = useState(false);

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
    setLoadError('');
    try {
      const current = await fetchMe();
      setMe(current);
      if (current.role !== 'admin') {
        setAdminsOnly(true);
        return;
      }
      setUsers(await fetchUsers());
    } catch (err) {
      if (handleAuth(err)) return;
      if (err instanceof Error && err.message === 'Admins only.') setAdminsOnly(true);
      else setLoadError(err instanceof Error ? err.message : 'Could not load the accounts.');
    }
  }, [handleAuth]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time load of the account list after mount
    void start();
  }, [start]);

  function showPassword(name: string, password: string) {
    setGiven({ name, password });
    setCopied(false);
  }

  async function reload() {
    try {
      setUsers(await fetchUsers());
    } catch (err) {
      if (!handleAuth(err)) setError('Done, but the list could not be refreshed. Reload the page to see it.');
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const out = await addUser({ username: username.trim(), displayName: displayName.trim(), role });
      showPassword(out.user.displayName, out.password);
      setDisplayName('');
      setUsername('');
      setRole('user');
      setShowForm(false);
      await reload();
    } catch (err) {
      if (!handleAuth(err)) setError(err instanceof Error ? err.message : 'Could not add that person.');
    } finally {
      setBusy(false);
    }
  }

  async function act(user: User, action: 'reset' | 'disable' | 'enable' | 'role', newRole?: Role) {
    if (acting) return;
    setActing(true);
    setError('');
    try {
      const out = await updateUser(user.id, action, newRole);
      if (out.password) showPassword(out.user.displayName, out.password);
      await reload();
    } catch (err) {
      if (!handleAuth(err)) setError(err instanceof Error ? err.message : 'Could not update that account.');
    } finally {
      setActing(false);
    }
  }

  async function copy() {
    if (!given) return;
    try {
      await navigator.clipboard.writeText(given.password);
      setCopied(true);
    } catch {
      setError('Could not copy. Select the password and copy it by hand.');
    }
  }

  if (adminsOnly) {
    return (
      <main className="flex h-screen flex-col items-center justify-center gap-3 text-sm">
        <p role="alert">Admins only.</p>
        <Link href="/" className="text-blue-600 hover:underline">
          Back to B-AI
        </Link>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="flex h-screen flex-col items-center justify-center gap-3 text-sm">
        <p role="alert" className="text-red-600">
          {loadError}
        </p>
        <button type="button" onClick={() => void start()} className="rounded-lg border border-zinc-300 px-3 py-2 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900">
          Try again
        </button>
      </main>
    );
  }

  if (!me) {
    return <main className="flex h-screen items-center justify-center text-sm text-zinc-500">Loading…</main>;
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-2xl font-bold tracking-tight">
            B<span className="text-blue-600">-AI</span>
          </div>
          <h1 className="text-sm text-zinc-500">Accounts</h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/" className="text-blue-600 hover:underline">
            Back to B-AI
          </Link>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-blue-600 px-3 py-2 font-medium text-white hover:bg-blue-700"
          >
            + Add person
          </button>
        </div>
      </div>

      {given && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 p-3 text-sm text-zinc-900 dark:border-blue-800 dark:bg-blue-950 dark:text-zinc-100">
          <span>
            Starting password for {given.name}: <strong className="font-mono">{given.password}</strong> — give it to them now; it won’t be shown again.
          </span>
          <button type="button" onClick={() => void copy()} className={smallBtn}>
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" onClick={() => setGiven(null)} className={smallBtn}>
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {showForm && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3 rounded-lg border border-zinc-300 p-3 dark:border-zinc-700">
          <label className="flex flex-col gap-1 text-sm">
            Name
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required autoFocus className={field} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="off" className={field} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Role
            <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={field}>
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? 'Adding…' : 'Add'}
          </button>
        </form>
      )}

      <table className="w-full text-left text-sm">
        <thead className="text-zinc-500">
          <tr>
            <th className="py-2 font-medium">Name</th>
            <th className="py-2 font-medium">Username</th>
            <th className="py-2 font-medium">Role</th>
            <th className="py-2 font-medium">Status</th>
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const self = u.id === me.id;
            return (
              <tr key={u.id} className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="py-2">{u.displayName}</td>
                <td className="py-2">{u.username}</td>
                <td className="py-2">{u.role === 'admin' ? 'Admin' : 'User'}</td>
                <td className="py-2">{u.disabled ? 'Disabled' : 'Active'}</td>
                <td className="flex flex-wrap justify-end gap-2 py-2">
                  {!self && (
                    <>
                      <button type="button" disabled={acting} onClick={() => void act(u, 'reset')} className={smallBtn}>
                        Reset password
                      </button>
                      <button type="button" disabled={acting} onClick={() => void act(u, u.disabled ? 'enable' : 'disable')} className={smallBtn}>
                        {u.disabled ? 'Enable' : 'Disable'}
                      </button>
                      <button type="button" disabled={acting} onClick={() => void act(u, 'role', u.role === 'admin' ? 'user' : 'admin')} className={smallBtn}>
                        {u.role === 'admin' ? 'Make user' : 'Make admin'}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <UsagePanel />
    </main>
  );
}
