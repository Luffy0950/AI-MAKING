'use client';

import type { UIMessage } from 'ai';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { parseSuggestions } from '@/lib/suggestions';
import { getSources } from '@/lib/sources';
import { checkCitations } from '@/lib/citations';
import { CodeBlock } from './CodeBlock';
import { Sources } from './Sources';
import { SuggestionChips } from './SuggestionChips';
import { ReportCard } from './ReportCard';
import { AppCard } from './AppCard';
import { APP_FAILED, appPartStatuses } from '@/lib/app/status';
import type { AppInput } from '@/lib/app/schema';
import { fileIcon } from './AttachmentBar';
import { Feedback } from './Feedback';
import type { Rating } from '@/lib/db/feedback';
import type { ReportOutline } from '@/lib/report/outline';

type Props = {
  message: UIMessage;
  /** Show suggestion chips (only for the latest finished answer). */
  showSuggestions: boolean;
  onSuggestion: (text: string) => void;
  /** Version number of each create_report and create_app call in the chat, by toolCallId. */
  versions: Map<string, number>;
  /** True while this message's answer is still streaming. */
  live: boolean;
  /** toolCallId of the newest app in the chat: only its HTML preview starts by itself. */
  latestAppId?: string;
  /** This person's thumbs up/down on the answer. */
  rating?: Rating;
  onRate?: (rating: Rating | null) => void;
};

type ReportPart = { type: 'tool-create_report'; toolCallId: string; state: string; input?: ReportOutline; output?: { ok?: boolean } };
type AppPart = { type: 'tool-create_app'; toolCallId: string; state: string; input?: AppInput; output?: { ok?: boolean } };


export function Message({ message, showSuggestions, onSuggestion, versions, live, latestAppId, rating, onRate }: Props) {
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
  const { body: rawBody, suggestions } = parseSuggestions(answer);
  // Only sources this answer's search really opened: [n] becomes a link, invented links are removed.
  const sources = getSources(message);
  const { body, cited, removed } = checkCitations(rawBody, sources);
  const searching = message.parts.flatMap((p) => {
    if (p.type !== 'tool-web_search') return [];
    const t = p as { state?: string; input?: { query?: string } };
    return t.state === 'input-streaming' || t.state === 'input-available' ? [t.input?.query ?? ''] : [];
  });
  const backup = (message.metadata as { backup?: string } | undefined)?.backup;
  const reports = message.parts.filter((p): p is typeof p & ReportPart => p.type === 'tool-create_report') as ReportPart[];
  const writing = reports.some((r) => r.state === 'input-streaming' || r.state === 'input-available');
  const done = reports.filter((r) => r.state === 'output-available' && r.output?.ok && r.input);
  const appParts = message.parts.filter((p) => p.type === 'tool-create_app') as unknown as AppPart[];
  const appStatuses = appPartStatuses(appParts, live);
  const apps = appParts.map((part, i) => ({ part, status: appStatuses[i] }));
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
          a: ({ href, children }) => {
            const citation = typeof children === 'string' && /^\[\d+\]$/.test(children);
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                title={citation ? sources.find((s) => s.url === href)?.title : undefined}
                className={
                  citation
                    ? 'mx-0.5 rounded-md bg-blue-50 px-1 py-0.5 align-[0.15em] text-[0.7em] font-semibold text-blue-700 no-underline hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-300'
                    : undefined
                }
              >
                {children}
              </a>
            );
          },
        }}
      >
        {body}
      </ReactMarkdown>
      {done.map((r) => (
        <ReportCard key={r.toolCallId} outline={r.input!} version={versions.get(r.toolCallId) ?? 1} />
      ))}
      {writing && <p className="not-prose text-sm text-zinc-500">Writing report…</p>}
      {apps.map(({ part, status }) =>
        status === 'done' && part.input ? (
          <AppCard
            key={part.toolCallId}
            app={part.input}
            version={versions.get(part.toolCallId) ?? 1}
            autoStart={part.toolCallId === latestAppId}
          />
        ) : status === 'building' ? (
          <p key={part.toolCallId} className="not-prose text-sm text-zinc-500">
            Building your app…
          </p>
        ) : status === 'failed' ? (
          <p key={part.toolCallId} className="not-prose text-sm text-amber-700 dark:text-amber-400">
            {APP_FAILED}
          </p>
        ) : null,
      )}
      {backup && (
        <p className="not-prose mt-2 text-xs text-zinc-500">
          Answered by the backup AI ({backup}) because Gemini&apos;s free limit was reached.
        </p>
      )}
      <Sources sources={sources} cited={cited} removed={removed} />
      {!live && onRate && (body || done.length > 0 || apps.length > 0) && <Feedback rating={rating} onRate={onRate} />}
      {showSuggestions && <SuggestionChips items={suggestions} onPick={onSuggestion} />}
    </div>
  );
}
