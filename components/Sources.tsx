import type { Source } from '@/lib/sources';

/** Numbered list of real web sources. Renders nothing when there are none. */
export function Sources({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="mt-3 border-t border-zinc-200 pt-2 text-sm dark:border-zinc-800">
      <div className="mb-1 font-medium text-zinc-500">Sources</div>
      <ol className="space-y-1">
        {sources.map((s) => (
          <li key={s.url} className="truncate">
            <span className="text-zinc-500">[{s.n}] </span>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline dark:text-blue-400">
              {s.title}
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
