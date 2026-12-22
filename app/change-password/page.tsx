'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { changePassword } from '@/lib/chats-client';

const inputClass = 'rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700';

export default function ChangePasswordPage() {
  const router = useRouter();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (next !== again) {
      setError('The two new passwords don’t match.');
      return;
    }
    setBusy(true);
    try {
      await changePassword(current, next);
      router.replace('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the password.');
      setBusy(false);
    }
  }

  return (
    <main className="flex h-screen items-center justify-center">
      <form onSubmit={submit} className="flex w-80 flex-col gap-3">
        <div className="text-2xl font-bold tracking-tight">
          B<span className="text-blue-600">-AI</span>
        </div>
        <h1 className="text-lg font-semibold">Choose a new password</h1>
        <label className="flex flex-col gap-1 text-sm">
          Starting or current password
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          New password (at least 8 characters)
          <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} required className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Type the new password again
          <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required className={inputClass} />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </main>
  );
}
