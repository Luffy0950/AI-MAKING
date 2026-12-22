'use client';

import { useEffect, useState } from 'react';
import type { UsageSummary } from '@/lib/db/usage';

type Usage = UsageSummary & { feedback: { up: number; down: number } };

const when = (at: number) => new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Last 7 days of AI use. The log never holds what people asked or what B-AI answered. */
export function UsagePanel() {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch('/api/admin/usage', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setUsage, () => setFailed(true));
  }, []);

  if (failed) return <p className="text-sm text-red-600">Could not load usage. Reload the page to try again.</p>;
  if (!usage) return <p className="text-sm text-zinc-500">Loading usage…</p>;
  const total = usage.people.reduce((n, p) => n + p.requests, 0);
  const errors = usage.people.reduce((n, p) => n + p.errors, 0);

  return (
    <section aria-labelledby="usage-title" className="mt-6 flex flex-col gap-3">
      <div>
        <h2 id="usage-title" className="text-lg font-bold">Last 7 days</h2>
        <p className="text-sm text-zinc-500">Counts only. B-AI does not log what people ask or what it answers.</p>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Questions', total],
          ['Errors', errors],
          ['Good answers', usage.feedback.up],
          ['Bad answers', usage.feedback.down],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <dt className="text-xs text-zinc-500">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {usage.people.length > 0 && (
        <table className="w-full text-left text-sm">
          <thead className="text-zinc-500">
            <tr>
              <th className="py-2 font-medium">Person</th>
              <th className="py-2 text-right font-medium">Questions</th>
              <th className="py-2 text-right font-medium">Errors</th>
              <th className="py-2 text-right font-medium">Tokens in / out</th>
              <th className="py-2 text-right font-medium">Avg. time</th>
            </tr>
          </thead>
          <tbody>
            {usage.people.map((p) => (
              <tr key={p.name} className="border-t border-zinc-200 tabular-nums dark:border-zinc-800">
                <td className="py-2">{p.name}</td>
                <td className="py-2 text-right">{p.requests}</td>
                <td className="py-2 text-right">{p.errors}</td>
                <td className="py-2 text-right">
                  {p.inputTokens.toLocaleString()} / {p.outputTokens.toLocaleString()}
                </td>
                <td className="py-2 text-right">{(p.avgMs / 1000).toFixed(1)} s</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {usage.recentErrors.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-semibold">Recent errors</h3>
          <ul className="space-y-1 text-sm">
            {usage.recentErrors.map((e, i) => (
              <li key={i} className="text-zinc-700 dark:text-zinc-300">
                <span className="text-zinc-500">{when(e.at)}</span> · {e.name} · {e.provider}: {e.error}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
