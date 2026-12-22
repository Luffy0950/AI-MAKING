'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from '@/lib/chats-client';

type Field = 'username' | 'password';
type Errors = Partial<Record<Field, string>>;

function validate(v: Record<Field, string>): Errors {
  const errors: Errors = {};
  if (!v.username.trim()) errors.username = 'Enter your username.';
  if (!v.password) errors.password = 'Enter your password.';
  return errors;
}

/** The LOG IN button and its sign-in dialog, styled as in the B-AI Website Builders design. */
export function LoginDialog() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ username: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setServerError('');
    const found = validate(values);
    setErrors(found);
    const first = (['username', 'password'] as Field[]).find((f) => found[f]);
    if (first) {
      form.current?.querySelector<HTMLInputElement>(`#${first}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const user = await signIn(values.username.trim(), values.password);
      router.replace(user.mustChangePassword ? '/change-password' : '/');
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Could not sign in.');
      setBusy(false);
    }
  }

  function field(id: Field, label: string, type: string, autoComplete: string) {
    const error = errors[id];
    return (
      <div>
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
          {label}
        </label>
        <div className="relative">
          <input
            id={id}
            type={type}
            autoComplete={autoComplete}
            autoCapitalize="none"
            spellCheck={false}
            value={values[id]}
            onChange={(e) => {
              setValues({ ...values, [id]: e.target.value });
              setErrors({ ...errors, [id]: undefined });
            }}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
            className={`h-12 w-full rounded-xl border bg-white px-3.5 text-base ${
              id === 'password' ? 'pr-18' : ''
            } ${error ? 'border-[#c02626]' : 'border-[#7d858c]'}`}
          />
          {id === 'password' && (
            <button
              type="button"
              aria-pressed={showPassword}
              aria-label="Show password"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0.5 right-0.5 min-w-15 rounded-xl px-3 text-sm font-semibold text-[#0b5fe0]"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          )}
        </div>
        {error && (
          <p id={`${id}-error`} className="mt-1.5 text-sm text-[#c02626]">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <button className="login" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Log in
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="auth-title"
        onClose={() => setOpen(false)}
        onPointerDown={(e) => e.target === e.currentTarget && setOpen(false)}
        className="auth m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-white text-[#0d1411]"
      >
        <form ref={form} onSubmit={submit} noValidate className="grid gap-4 p-7">
          <div className="flex items-center justify-between">
            <h2 id="auth-title" className="text-2xl font-extrabold tracking-tight [font-stretch:125%]">
              Log in
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-black/5"
            >
              <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
                <path d="m4 4 12 12M16 4 4 16" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </div>
          <p role="alert" className="text-sm font-medium text-[#c02626] empty:hidden">
            {serverError}
          </p>
          {field('username', 'Username', 'text', 'username')}
          {field('password', 'Password', showPassword ? 'text' : 'password', 'current-password')}
          <button
            type="submit"
            aria-disabled={busy}
            className="press mt-1 h-12 rounded-xl bg-[#0b5fe0] font-bold text-white hover:bg-[#084ab0] aria-disabled:opacity-70"
          >
            {busy ? 'One moment…' : 'Log in'}
          </button>
          <p className="text-center text-sm">No account yet? Ask your B-AI admin.</p>
        </form>
      </dialog>
    </>
  );
}
