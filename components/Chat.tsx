'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type FileUIPart, type UIMessage } from 'ai';
import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Message } from './Message';
import { AttachmentBar } from './AttachmentBar';
import { ACCEPT, checkFiles } from '@/lib/files/accept';
import { dropOlderFileData } from '@/lib/files/storage';
import { appVersions, latestAppId, reportVersions } from '@/lib/report/versions';
import { greeting } from '@/lib/greeting';
import { fetchRatings, rateAnswer } from '@/lib/chats-client';
import type { Rating } from '@/lib/db/feedback';
import { STARTERS, type Starter } from '@/lib/starters';
import { ArrowUpIcon, BLetter, CodeIcon, IdeaIcon, PaperclipIcon, ReportIcon, StopIcon } from './icons';

const STARTER_ICONS: Record<Starter['id'], typeof CodeIcon> = { report: ReportIcon, app: CodeIcon, idea: IdeaIcon, file: PaperclipIcon };
// Press feedback for buttons; no movement for people who turn motion off.
const press = 'transition duration-150 active:scale-[0.96] motion-reduce:transform-none';

const PRIVACY_NOTE = "B-AI is an AI and can make mistakes. Check important facts, and don't paste confidential data.";
function goTo(path: string) {
  window.location.assign(path);
}

const transport = new DefaultChatTransport({
  api: '/api/chat',
  // Only the newest attachment is sent again; it keeps each request under the hosting upload limit.
  prepareSendMessagesRequest: ({ body, id, messages, trigger, messageId }) => ({
    body: { ...body, id, messages: dropOlderFileData(messages), trigger, messageId },
  }),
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
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const versions = useMemo(() => new Map([...reportVersions(messages), ...appVersions(messages)]), [messages]);
  const newestApp = useMemo(() => latestAppId(messages), [messages]);
  const busy = status === 'submitted' || status === 'streaming';

  useEffect(() => {
    if (initialMessages.length === 0) return;
    fetchRatings(id).then(setRatings, () => {});
  }, [id, initialMessages.length]);

  // Show the vote at once; put it back if the server could not save it.
  function rate(messageId: string, rating: Rating | null) {
    const before = ratings[messageId];
    setRatings((r) => {
      const next = { ...r };
      if (rating) next[messageId] = rating;
      else delete next[messageId];
      return next;
    });
    rateAnswer(id, messageId, rating).catch(() =>
      setRatings((r) => {
        const back = { ...r };
        if (before) back[messageId] = before;
        else delete back[messageId];
        return back;
      }),
    );
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  function addFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const problem = checkFiles(files, pending);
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

  // A starter fills the box and puts the cursor at the end, so the person finishes the request.
  function pickStarter(s: Starter) {
    setInput(s.prompt);
    if (s.id === 'file' && pending.length === 0) fileInputRef.current?.click();
    requestAnimationFrame(() => {
      const el = textRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }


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
        className={`rounded-[28px] bg-[#dfe4ea] px-4 pt-4 pb-2.5 ring-1 ring-slate-900/5 transition duration-150 focus-within:bg-white focus-within:shadow-xl focus-within:shadow-slate-900/10 focus-within:ring-2 focus-within:ring-blue-500/60 hover:ring-slate-900/15 dark:bg-slate-800 dark:focus-within:bg-slate-800 ${empty ? 'min-h-[140px]' : ''}`}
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
          ref={textRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          rows={empty ? 2 : 1}
          placeholder="Ask B-AI anything…"
          className="block max-h-48 w-full resize-none bg-transparent px-2 py-1 text-[17px] leading-relaxed text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100"
        />
        <div className={`flex items-center gap-2 ${empty ? 'mt-5' : 'mt-1'}`}>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            aria-label="Attach files"
            title="Attach PDF, Word, Excel, CSV or text files"
            className={`-ml-1 flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-slate-700 hover:bg-slate-900/5 hover:text-slate-900 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 ${press}`}
          >
            <PaperclipIcon size={19} />
            <span className="hidden sm:inline">Attach</span>
          </button>
          <span className="ml-auto hidden text-xs text-slate-500 md:inline">
            <kbd className="font-sans font-semibold">Enter</kbd> to send · <kbd className="font-sans font-semibold">Shift + Enter</kbd> new line
          </span>
          {busy ? (
            <button
              type="button"
              onClick={() => stop()}
              aria-label="Stop answering"
              title="Stop"
              className={`ml-auto grid size-11 place-items-center rounded-full bg-slate-900 text-white hover:bg-slate-700 md:ml-0 ${press}`}
            >
              <StopIcon size={18} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send"
              title="Send"
              className={`ml-auto grid size-11 place-items-center rounded-full bg-blue-600 text-white shadow-md shadow-blue-600/30 hover:bg-blue-700 disabled:bg-slate-400/50 disabled:shadow-none md:ml-0 dark:disabled:bg-slate-700 ${press} disabled:active:scale-100`}
            >
              <ArrowUpIcon size={20} strokeWidth={2.5} />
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
          <div className="w-full max-w-[640px]">
            <h1 className="flex items-center justify-center gap-3 text-center font-display text-[1.9rem] leading-tight font-extrabold tracking-tight text-slate-900 uppercase [font-stretch:110%] sm:text-[2.4rem] dark:text-slate-100">
              <BLetter className="text-[1.2em] leading-none" />
              {greeting(new Date().getHours(), userName)}
            </h1>
            <p className="mt-2 mb-6 text-center text-lg text-slate-600 dark:text-slate-400">What should we work on today?</p>
            {composer}
            <ul aria-label="Ideas to start with" className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {STARTERS.map((s) => {
                const Icon = STARTER_ICONS[s.id];
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => pickStarter(s)}
                      className={`group flex min-h-16 w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left hover:border-blue-300 hover:bg-blue-50/60 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 ${press}`}
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 transition-colors duration-150 group-hover:bg-blue-600 group-hover:text-white dark:bg-slate-800 dark:text-slate-200">
                        <Icon size={20} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[15px] font-semibold text-slate-900 dark:text-slate-100">{s.label}</span>
                        <span className="block text-sm text-slate-500">{s.hint}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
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
                  versions={versions}
                  // Only the answer being written now: while a new question is sent, the last answer is finished.
                  live={busy && i === messages.length - 1 && m.role === 'assistant'}
                  latestAppId={newestApp}
                  rating={ratings[m.id]}
                  onRate={(r) => rate(m.id, r)}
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
