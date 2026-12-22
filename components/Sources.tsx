import type { Source } from '@/lib/sources';

const KIND_LABEL = {
  official: { text: 'Official', className: 'bg-green-50 text-green-800 ring-green-600/20 dark:bg-green-950 dark:text-green-300' },
  community: { text: 'Opinion', className: 'bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-950 dark:text-amber-300' },
  other: { text: 'Website', className: 'bg-slate-50 text-slate-700 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300' },
} as const;

function checkedOn(date?: string): string | null {
  if (!date) return null;
  const d = new Date(`${date}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

function Row({ s }: { s: Source }) {
  const kind = s.kind ? KIND_LABEL[s.kind] : null;
  const date = checkedOn(s.checked);
  return (
    <li className="flex gap-2">
      <span className="w-7 shrink-0 text-right font-semibold text-slate-500 tabular-nums">[{s.n}]</span>
      <div className="min-w-0">
        <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-700 hover:underline dark:text-blue-400">
          {s.title}
        </a>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
          {kind && <span className={`rounded px-1.5 py-0.5 font-medium ring-1 ring-inset ${kind.className}`}>{kind.text}</span>}
          <span>{s.site ?? s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</span>
          <span className="max-w-full truncate">{s.url}</span>
          {date && <span>Checked {date}</span>}
        </div>
      </div>
    </li>
  );
}

/**
 * Every web source of an answer: the ones it cites first, then the rest the search opened.
 * Renders nothing when the answer used no search.
 */
export function Sources({ sources, cited, removed = 0 }: { sources: Source[]; cited?: Set<number>; removed?: number }) {
  if (sources.length === 0 && removed === 0) return null;
  const used = cited && cited.size > 0 ? sources.filter((s) => cited.has(s.n)) : sources;
  const other = cited && cited.size > 0 ? sources.filter((s) => !cited.has(s.n)) : [];
  return (
    <div className="not-prose mt-4 border-t border-slate-200 pt-3 text-sm dark:border-slate-800">
      {used.length > 0 && (
        <>
          <h3 className="mb-2 font-semibold text-slate-700 dark:text-slate-300">Sources</h3>
          <ol className="space-y-2">
            {used.map((s) => (
              <Row key={s.url} s={s} />
            ))}
          </ol>
        </>
      )}
      {other.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-slate-500 hover:text-slate-700">Also found, not used in the answer ({other.length})</summary>
          <ol className="mt-2 space-y-2">
            {other.map((s) => (
              <Row key={s.url} s={s} />
            ))}
          </ol>
        </details>
      )}
      {removed > 0 && (
        <p className="mt-2 text-xs text-slate-500">
          B-AI removed {removed === 1 ? 'a link or source number' : `${removed} links or source numbers`} that did not come from the search.
        </p>
      )}
    </div>
  );
}
