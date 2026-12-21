'use client';

import { useState } from 'react';
import { slugify, type ReportOutline } from '@/lib/report/outline';
import { ReportPreview } from './ReportPreview';

type Format = 'docx' | 'pdf' | 'xlsx';
const FORMATS: Format[] = ['docx', 'pdf', 'xlsx'];

async function download(format: Format, outline: ReportOutline) {
  const res = await fetch('/api/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ format, outline }),
  });
  if (!res.ok) throw new Error(`export failed: ${res.status}`);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(outline.title)}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A created report: toolbar with download buttons above a page-style preview. */
export function ReportCard({ outline, version }: { outline: ReportOutline; version: number }) {
  const [busy, setBusy] = useState<Format | null>(null);
  const [failed, setFailed] = useState(false);

  async function onDownload(format: Format) {
    setBusy(format);
    setFailed(false);
    try {
      await download(format, outline);
    } catch (e) {
      console.error(e);
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="not-prose my-3 overflow-hidden rounded-xl border border-zinc-300 shadow-sm dark:border-zinc-700">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-300 bg-zinc-100 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900">
        <span className="min-w-0 truncate font-medium">
          📄 {outline.title} · Version {version}
        </span>
        <span className="flex items-center gap-1.5">
          {failed && <span className="text-red-600 dark:text-red-400">Download failed. Try again.</span>}
          {FORMATS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onDownload(f)}
              disabled={busy !== null}
              className="min-w-14 rounded-md border border-zinc-300 bg-white px-2 py-0.5 font-mono text-zinc-800 hover:border-blue-500 hover:text-blue-700 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
            >
              {busy === f ? '…' : `.${f}`}
            </button>
          ))}
        </span>
      </div>
      <ReportPreview outline={outline} />
    </div>
  );
}
