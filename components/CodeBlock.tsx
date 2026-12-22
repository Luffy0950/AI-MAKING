'use client';

import { useRef, useState, type ReactElement, type ReactNode } from 'react';
import { copyText } from '@/lib/copy';

/** Renders a fenced code block with a language label and a Copy button. */
export function CodeBlock({ children }: { children?: ReactNode }) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);

  const codeClass = (children as ReactElement<{ className?: string }>)?.props?.className ?? '';
  const language = /language-([\w-]+)/.exec(codeClass)?.[1] ?? 'code';

  async function copy() {
    try {
      await copyText(preRef.current?.innerText ?? '');
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="not-prose my-3 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-700 px-3 py-1 text-xs text-zinc-400">
        <span>{language}</span>
        <button type="button" onClick={copy} className="rounded px-2 py-0.5 hover:bg-zinc-800 hover:text-zinc-100">
          {copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy'}
        </button>
      </div>
      <pre ref={preRef} className="overflow-x-auto p-3 text-sm">
        {children}
      </pre>
    </div>
  );
}
