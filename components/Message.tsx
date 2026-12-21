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

type Props = {
  message: UIMessage;
  /** Show suggestion chips (only for the latest finished answer). */
  showSuggestions: boolean;
  onSuggestion: (text: string) => void;
};

export function Message({ message, showSuggestions, onSuggestion }: Props) {
  const text = message.parts.map((p) => (p.type === 'text' ? p.text : '')).join('');

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] whitespace-pre-wrap rounded-2xl bg-blue-600 px-4 py-2 text-white">{text}</div>
      </div>
    );
  }

  const { body, suggestions } = parseSuggestions(text);
  return (
    <div className="prose prose-zinc max-w-none dark:prose-invert">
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
      <Sources sources={getSources(message)} />
      {showSuggestions && <SuggestionChips items={suggestions} onPick={onSuggestion} />}
    </div>
  );
}
