'use client';

import { useMemo, useState } from 'react';
import hljs from 'highlight.js';
import { copyText } from '@/lib/copy';
import { downloadName, isPreviewLanguage, type AppInput, type AppLanguage } from '@/lib/app/schema';
import { AppPreview } from './AppPreview';

const LANGUAGE_LABEL: Record<AppLanguage, string> = {
  html: 'HTML',
  javascript: 'JavaScript',
  python: 'Python',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  csharp: 'C#',
  php: 'PHP',
  other: 'Code',
};

const NO_PREVIEW_NOTE = 'Live preview works for HTML, JavaScript and Python. Download this file and follow the steps to run it.';

type Tab = 'preview' | 'code' | 'run';

function highlighted(code: string, language: AppLanguage): string {
  const name = language === 'html' ? 'xml' : language === 'other' ? undefined : language;
  try {
    return name && hljs.getLanguage(name) ? hljs.highlight(code, { language: name }).value : hljs.highlightAuto(code).value;
  } catch {
    return hljs.highlightAuto(code).value;
  }
}

function download(app: AppInput) {
  const url = URL.createObjectURL(new Blob([app.code], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = downloadName(app.filename, app.language);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const tabClass = (active: boolean) =>
  `rounded-md px-2.5 py-1 text-sm ${
    active ? 'bg-white font-medium text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
  }`;

/** A built app: header with download, summary, then Preview / Code (or Code / How to run) tabs. */
/** autoStart: let an HTML preview start by itself (only the newest app in the chat does). */
export function AppCard({ app, version, autoStart = true }: { app: AppInput; version: number; autoStart?: boolean }) {
  const canPreview = isPreviewLanguage(app.language);
  const [tab, setTab] = useState<Tab>(canPreview ? 'preview' : 'code');
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const html = useMemo(() => (tab === 'code' ? highlighted(app.code, app.language) : ''), [tab, app.code, app.language]);

  async function onCopy() {
    try {
      await copyText(app.code);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
    setTimeout(() => setCopied(null), 2000);
  }

  const tabs: [Tab, string][] = canPreview
    ? [
        ['preview', 'Preview'],
        ['code', 'Code'],
      ]
    : [
        ['code', 'Code'],
        ['run', 'How to run'],
      ];

  return (
    <div className="not-prose my-3 overflow-hidden rounded-xl border border-zinc-300 shadow-sm dark:border-zinc-700">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-300 bg-zinc-100 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
        <span className="min-w-0 truncate font-medium">
          🧩 {app.title} · {LANGUAGE_LABEL[app.language]} · v{version}
        </span>
        <button
          type="button"
          onClick={() => download(app)}
          className="rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-zinc-800 hover:border-blue-500 hover:text-blue-700 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
        >
          Download
        </button>
      </div>
      {app.summary && <p className="px-3 pt-2 text-sm text-zinc-600 dark:text-zinc-400">{app.summary}</p>}
      <div className="flex gap-1 px-3 py-2">
        <div className="flex gap-1 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-900">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" className={tabClass(tab === id)} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="border-t border-zinc-200 dark:border-zinc-800">
        {tab === 'preview' && canPreview && <AppPreview language={app.language as 'html' | 'javascript' | 'python'} code={app.code} autoStart={autoStart} />}
        {tab === 'code' && (
          <div className="bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-700 px-3 py-1 text-xs text-zinc-400">
              <span>{downloadName(app.filename, app.language)}</span>
              <button type="button" onClick={onCopy} className="rounded px-2 py-0.5 hover:bg-zinc-800 hover:text-zinc-100">
                {copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy'}
              </button>
            </div>
            <pre className="max-h-[480px] overflow-auto p-3 text-sm text-zinc-100">
              <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
            </pre>
          </div>
        )}
        {tab === 'run' && (
          <div className="space-y-2 p-3 text-sm">
            <p className="text-zinc-500">{NO_PREVIEW_NOTE}</p>
            {app.howToRun && <p className="whitespace-pre-wrap">{app.howToRun}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
