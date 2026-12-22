import type { Block, ReportOutline } from '@/lib/report/outline';

const BLANK = '________________';

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'paragraph':
      return <p className="mb-2 leading-relaxed">{block.text}</p>;
    case 'bullets':
      return (
        <ul className="mb-2 list-disc space-y-0.5 pl-6">
          {block.items.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      );
    case 'numbered':
      return (
        <ol className="mb-2 list-decimal space-y-0.5 pl-6">
          {block.items.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ol>
      );
    case 'table':
      return (
        <div className="mb-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {block.columns.map((c, i) => (
                  <th key={i} className="border border-zinc-400 bg-[#DCE6F1] px-2 py-1 text-left font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r, i) => (
                <tr key={i}>
                  {block.columns.map((_, j) => (
                    <td key={j} className="border border-zinc-400 px-2 py-1 align-top">
                      {r[j] ?? ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** The report drawn like a printed page, matching the downloaded files' layout. */
export function ReportPreview({ outline }: { outline: ReportOutline }) {
  return (
    <div className="not-prose bg-white px-8 py-6 text-[15px] text-zinc-900">
      {outline.headerLines?.map((h, i) => (
        <p key={i} className="text-center font-bold">
          {h}
        </p>
      ))}
      <h2 className={`text-center text-2xl font-bold text-[#1F4E79] ${outline.headerLines?.length ? 'mt-3' : ''}`}>{outline.title}</h2>
      {outline.subtitle && <p className="text-center text-zinc-600">{outline.subtitle}</p>}
      {outline.meta?.length ? (
        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-0.5 sm:grid-cols-2">
          {outline.meta.map((m, i) => (
            <div key={i}>
              <dt className="inline font-semibold">{m.label}: </dt>
              <dd className="inline">{m.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {outline.sections.map((s, i) => (
        <section key={i} className="mt-5">
          <h3 className="mb-2 text-lg font-bold text-[#1F4E79]">{s.heading}</h3>
          {s.blocks.map((b, j) => (
            <BlockView key={j} block={b} />
          ))}
        </section>
      ))}
      {outline.signatures?.length ? (
        <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-6">
          {outline.signatures.map((sig, i) => (
            <div key={i}>
              <p className="mb-6">{sig.label}:</p>
              <p className={sig.name ? 'font-bold' : ''}>{sig.name || BLANK}</p>
              <p className="text-zinc-600">{sig.position || BLANK}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
