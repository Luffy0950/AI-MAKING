'use client';

import { useMemo, useState } from 'react';
import { buildPreviewDoc, PREVIEW_SANDBOX } from '@/lib/app/preview';
import type { PreviewLanguage } from '@/lib/app/schema';

const buttonClass =
  'rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-xs text-zinc-800 hover:border-blue-500 hover:text-blue-700 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100';

/**
 * Runs an app inside a sandboxed frame (no allow-same-origin, so it can't
 * touch B-AI). Run again and Stop live outside the frame, so they work even
 * when the app inside is stuck.
 */
export function AppPreview({ language, code }: { language: PreviewLanguage; code: string }) {
  const [run, setRun] = useState(0);
  const [stopped, setStopped] = useState(false);
  const doc = useMemo(() => buildPreviewDoc(language, code), [language, code]);

  return (
    <div>
      <div className="flex items-center justify-end gap-1.5 border-b border-zinc-200 px-3 py-1.5 dark:border-zinc-800">
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            setStopped(false);
            setRun((r) => r + 1);
          }}
        >
          Run again
        </button>
        <button type="button" className={buttonClass} onClick={() => setStopped(true)} disabled={stopped}>
          Stop
        </button>
      </div>
      {stopped ? (
        <p className="flex h-[360px] items-center justify-center text-sm text-zinc-500">Stopped.</p>
      ) : (
        <iframe
          key={run}
          title="App preview"
          sandbox={PREVIEW_SANDBOX}
          srcDoc={doc}
          className="block h-[360px] w-full bg-white"
        />
      )}
    </div>
  );
}
