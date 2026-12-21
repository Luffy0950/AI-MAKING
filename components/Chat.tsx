'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Message } from './Message';

const PRIVACY_NOTE = "Free tier: don't paste confidential or sensitive data.";
const transport = new DefaultChatTransport({ api: '/api/chat' });

type Props = {
  id: string;
  initialMessages: UIMessage[];
  /** Called after each finished response with the full conversation. */
  onSave: (id: string, messages: UIMessage[]) => void;
};

export function Chat({ id, initialMessages, onSave }: Props) {
  const { messages, sendMessage, status, stop, error, regenerate, clearError } = useChat({
    id,
    messages: initialMessages,
    transport,
    onFinish: ({ messages }) => onSave(id, messages),
  });
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const busy = status === 'submitted' || status === 'streaming';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    clearError();
    sendMessage({ text: trimmed });
    setInput('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(input);
    }
  }

  const lastAssistantIndex = messages.findLastIndex((m) => m.role === 'assistant');

  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
          {messages.length === 0 && (
            <div className="pt-24 text-center text-zinc-500">
              <h1 className="mb-2 text-2xl font-semibold text-zinc-800 dark:text-zinc-200">Hi, I’m B-AI. What can I help with?</h1>
              <p>Ask anything: explanations, ideas, step-by-step guides, code.</p>
            </div>
          )}
          {messages.map((m, i) => (
            <Message
              key={m.id}
              message={m}
              showSuggestions={i === lastAssistantIndex && !busy}
              onSuggestion={send}
            />
          ))}
          {status === 'submitted' && <p className="text-sm text-zinc-500">Thinking…</p>}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto max-w-3xl px-4 py-3">
          {error && (
            <div className="mb-2 flex items-center justify-between rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              <span>{error.message}</span>
              <button type="button" onClick={() => regenerate()} className="ml-3 font-medium underline">
                Retry
              </button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder="Ask anything..."
              className="max-h-48 flex-1 resize-none rounded-xl border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-blue-500 dark:border-zinc-700"
            />
            {busy ? (
              <button type="button" onClick={() => stop()} className="rounded-xl bg-zinc-700 px-4 py-2 text-white">
                Stop
              </button>
            ) : (
              <button type="submit" disabled={!input.trim()} className="rounded-xl bg-blue-600 px-4 py-2 text-white disabled:opacity-40">
                Send
              </button>
            )}
          </form>
          <p className="mt-1.5 text-xs text-zinc-500">{PRIVACY_NOTE}</p>
        </div>
      </div>
    </section>
  );
}
