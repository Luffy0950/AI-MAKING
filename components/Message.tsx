'use client';

import type { UIMessage } from 'ai';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { parseSuggestions } from '@/lib/suggestions';
import { getSources } from '@/lib/sources';
import { CodeBlock } from './CodeBlock';
import { Sources } from './Sources';
import { SuggestionChips } from './SuggestionChips';
import { ReportCard } from './ReportCard';
import { fileIcon } from './AttachmentBar';
import type { ReportOutline } from '@/lib/report/outline';

type Props = {
  message: UIMessage;
  /** Show suggestion chips (only for the latest finished answer). */
  showSuggestions: boolean;
  onSuggestion: (text: string) => void;
  /** Version number of each create_report call in the chat, by toolCallId. */
  versions: Map<string, number>;
};

type ReportPart = { type: 'tool-create_report'; toolCallId: string; state: string; input?: ReportOutline; output?: { ok?: boolean } };

export function Message({ message, showSuggestions, onSuggestion, versions }: Props) {
  const text = message.parts.map((p) => (p.type === 'text' ? p.text : '')).join('');

  if (message.role === 'user') {
    const files = message.parts.flatMap((p) =>
      p.type === 'file' ? [{ name: p.filename ?? 'file', mediaType: p.mediaType, saved: p.url !== '' }] : [],
    );
    return (
      <div className="flex justify-end">
        <div className="flex max-w-[80%] flex-col items-end gap-1.5">
          {files.length > 0 && (
            <ul className="flex flex-wrap justify-end gap-1.5">
              {files.map((f, i) => (
                <li
                  key={i}
                  title={f.saved ? f.name : `${f.name} (not saved: attach it again to use it)`}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-sm ${
                    f.saved
                      ? 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900'
                  }`}
                >
                  <span aria-hidden>{fileIcon(f.name, f.mediaType)}</span>
                  <span className="max-w-48 truncate">{f.name}</span>
                  {!f.saved && <span className="text-xs">not saved</span>}
                </li>
              ))}
            </ul>
          )}
          {text && <div className="whitespace-pre-wrap rounded-2xl bg-blue-600 px-4 py-2 text-white">{text}</div>}
        </div>
      </div>
    );
  }

  // Text from each step (before and after a web search) is its own part: keep them as separate paragraphs.
  const answer = message.parts.flatMap((p) => (p.type === 'text' && p.text ? [p.text] : [])).join('\n\n');
  const { body, suggestions } = parseSuggestions(answer);
  const searching = message.parts.flatMap((p) => {
    if (p.type !== 'tool-web_search') return [];
    const t = p as { state?: string; input?: { query?: string } };
    return t.state === 'input-streaming' || t.state === 'input-available' ? [t.input?.query ?? ''] : [];
  });
  const backup = (message.metadata as { backup?: string } | undefined)?.backup;
  const reports = message.parts.filter((p): p is typeof p & ReportPart => p.type === 'tool-create_report') as ReportPart[];
  const writing = reports.some((r) => r.state === 'input-streaming' || r.state === 'input-available');
  const done = reports.filter((r) => r.state === 'output-available' && r.output?.ok && r.input);
  return (
    <div className="prose prose-zinc max-w-none dark:prose-invert">
      {searching.map((q, i) => (
        <p key={i} className="not-prose text-sm text-zinc-500">
          Searching the web{q ? ` for “${q}”` : ''}…
        </p>
      ))}
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {body}
      </ReactMarkdown>
      {done.map((r) => (
        <ReportCard key={r.toolCallId} outline={r.input!} version={versions.get(r.toolCallId) ?? 1} />
      ))}
      {writing && <p className="not-prose text-sm text-zinc-500">Writing report…</p>}
      {backup && (
        <p className="not-prose mt-2 text-xs text-zinc-500">
          Answered by the backup AI ({backup}) because Gemini&apos;s free limit was reached.
        </p>
      )}
      <Sources sources={getSources(message)} />
      {showSuggestions && <SuggestionChips items={suggestions} onPick={onSuggestion} />}
    </div>
  );
}
