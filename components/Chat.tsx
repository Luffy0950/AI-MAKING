'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type FileUIPart, type UIMessage } from 'ai';
import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Message } from './Message';
import { AttachmentBar } from './AttachmentBar';
import { ACCEPT, checkFiles } from '@/lib/files/accept';
import { appVersions, latestAppId, reportVersions } from '@/lib/report/versions';
import { greeting } from '@/lib/greeting';
import { ArrowUpIcon, BMark, PlusIcon, StopIcon } from './icons';

const PRIVACY_NOTE = "Free tier: don't paste confidential or sensitive data.";
function goTo(path: string) {
  window.location.assign(path);
}

const transport = new DefaultChatTransport({
  api: '/api/chat',
  // A lost session or a starting password sends the person to the right screen instead of an error.
  fetch: async (input, init) => {
    const res = await fetch(input, init);
    if (res.status === 401) goTo('/login');
    else if (res.status === 403) {
      const body = await res.clone().json().catch(() => ({}));
      if ((body as { error?: string }).error === 'must_change_password') goTo('/change-password');
    }
    return res;
  },
});

// Browsers often leave file.type empty for .csv/.md (and sometimes .docx/.xlsx) on Windows.
const TYPE_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  txt: 'text/plain',
  md: 'text/markdown',
};

function toFilePart(file: File): Promise<FileUIPart> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      resolve({ type: 'file', mediaType: file.type || TYPE_BY_EXT[ext] || 'application/octet-stream', filename: file.name, url: String(reader.result) });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

type Props = {
  id: string;
  initialMessages: UIMessage[];
  /** Called after each finished response with the full conversation. */
  onSave: (id: string, messages: UIMessage[]) => void;
  /** Shown in the greeting on an empty chat. */
  userName: string;
};

export function Chat({ id, initialMessages, onSave, userName }: Props) {
  const { messages, sendMessage, status, stop, error, regenerate, clearError } = useChat({
    id,
    messages: initialMessages,
    transport,
    onFinish: ({ messages }) => onSave(id, messages),
  });
  const [input, setInput] = useState('');
  const [pending, setPending] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const versions = useMemo(() => new Map([...reportVersions(messages), ...appVersions(messages)]), [messages]);
  const newestApp = useMemo(() => latestAppId(messages), [messages]);
  const busy = status === 'submitted' || status === 'streaming';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  function addFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const problem = checkFiles(files, pending.length);
    setFileError(problem);
    if (!problem) setPending((p) => [...p, ...files]);
  }

  async function send(text: string) {
    const trimmed = text.trim();
    if ((!trimmed && pending.length === 0) || busy) return;
    clearError();
    let files: FileUIPart[] = [];
    try {
      files = await Promise.all(pending.map(toFilePart));
    } catch {
      setFileError('Could not read a file. Please attach it again.');
      return;
    }
    sendMessage({ text: trimmed, files });
    setInput('');
    setPending([]);
    setFileError(null);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(input);
    }
  }

  const lastAssistantIndex = messages.findLastIndex((m) => m.role === 'assistant');

  const empty = messages.length === 0;
  const canSend = Boolean(input.trim()) || pending.length > 0;
  const composer = (
    <div>
      {error && (
        <div className="mb-2 flex items-center justify-between rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          <span>{error.message}</span>
          <button type="button" onClick={() => regenerate()} className="ml-3 font-medium underline">
            Retry
          </button>
        </div>
      )}
      <AttachmentBar files={pending} onRemove={(i) => setPending((p) => p.filter((_, j) => j !== i))} error={fileError} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="rounded-3xl bg-[#f1f3f7] p-3 ring-1 ring-slate-900/5 transition focus-within:bg-white focus-within:shadow-lg focus-within:shadow-blue-900/5 focus-within:ring-blue-500/40 dark:bg-slate-800 dark:focus-within:bg-slate-800"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <label htmlFor={`ask-${id}`} className="sr-only">
          Message B-AI
        </label>
        <textarea
          id={`ask-${id}`}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          rows={empty ? 3 : 1}
          placeholder="Ask anything..."
          className="block max-h-48 w-full resize-none bg-transparent px-2 py-1 text-base text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
        />
        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            aria-label="Attach files"
            title="Attach PDF, Word, Excel, CSV or text files"
            className="grid size-10 place-items-center rounded-full text-slate-600 ring-1 ring-slate-300 transition hover:bg-white hover:text-blue-600 hover:ring-blue-400 disabled:opacity-40 dark:text-slate-300 dark:ring-slate-600 dark:hover:bg-slate-700"
          >
            <PlusIcon size={20} />
          </button>
          {busy ? (
            <button
              type="button"
              onClick={() => stop()}
              aria-label="Stop answering"
              className="grid size-10 place-items-center rounded-full bg-slate-800 text-white transition hover:bg-slate-700"
            >
              <StopIcon size={18} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send"
              className="grid size-10 place-items-center rounded-full bg-blue-600 text-white shadow-md shadow-blue-600/30 transition hover:bg-blue-700 disabled:bg-slate-300 disabled:shadow-none dark:disabled:bg-slate-600"
            >
              <ArrowUpIcon size={20} />
            </button>
          )}
        </div>
      </form>
      <p className="mt-2 text-center text-xs text-slate-500">{PRIVACY_NOTE}</p>
    </div>
  );

  return (
    <section
      className={`relative flex min-h-0 min-w-0 flex-1 flex-col ${dragging ? 'ring-2 ring-inset ring-blue-500' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-blue-50/80 text-lg font-medium text-blue-700 dark:bg-blue-950/80 dark:text-blue-200">
          Drop files to attach
        </div>
      )}
      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 pb-16">
          <div className="chat-hello w-full max-w-3xl">
            <h1 className="mb-8 flex items-center justify-center gap-3 text-center text-3xl font-bold tracking-tight text-slate-800 sm:text-4xl dark:text-slate-100">
              <BMark size={44} className="shrink-0 drop-shadow-sm" />
              {greeting(new Date().getHours(), userName)}
            </h1>
            {composer}
            <p className="mt-4 text-center text-sm text-slate-500">
              Attach Excel, CSV, PDF or Word files, or ask for a report or a small app.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
              {messages.map((m, i) => (
                <Message
                  key={m.id}
                  message={m}
                  showSuggestions={i === lastAssistantIndex && !busy}
                  onSuggestion={send}
                  versions={versions}
                  // Only the answer being written now: while a new question is sent, the last answer is finished.
                  live={busy && i === messages.length - 1 && m.role === 'assistant'}
                  latestAppId={newestApp}
                />
              ))}
              {status === 'submitted' && <p className="text-sm text-zinc-500">Thinking…</p>}
              <div ref={bottomRef} />
            </div>
          </div>
          <div className="mx-auto w-full max-w-3xl px-4 pb-4">{composer}</div>
        </>
      )}
    </section>
  );
}
