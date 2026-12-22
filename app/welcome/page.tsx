import Link from 'next/link';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { BMark, CodeIcon, IdeaIcon, ReportIcon, Wordmark } from '@/components/icons';

export const metadata: Metadata = { title: 'Welcome to B-AI' };

export default function WelcomePage() {
  return (
    <main className="welcome relative flex min-h-screen flex-col overflow-hidden bg-[#f3f4f7] text-slate-900">
      {/* Soft swoosh behind the art */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-10 h-[620px] w-[980px] rounded-[50%] bg-[#e6e8ee]" />
      <Dots className="left-[46%] top-14" />
      <Dots className="bottom-[22%] right-8" />

      <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-6 pt-12 pb-28 md:px-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-0">
        <section className="w-rise">
          <h1 className="leading-[0.85]">
            <Wordmark className="block text-[clamp(5rem,14vw,11rem)]" />
            <span className="mt-6 block text-[clamp(2rem,4.2vw,3.5rem)] font-black tracking-tight">WEBSITE</span>
            <span className="block text-[clamp(2rem,4.2vw,3.5rem)] font-light tracking-tight text-slate-700">BUILDERS</span>
          </h1>
          <p className="mt-6 max-w-sm text-base leading-relaxed text-slate-600">
            Ask questions with sources, turn files into reports, and build small apps you can try right in the chat.
          </p>
          <Link
            href="/login"
            className="group mt-8 inline-flex min-h-11 items-center gap-2 rounded-full bg-blue-600 px-6 text-sm font-bold tracking-widest text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
          >
            LOG IN
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
              →
            </span>
          </Link>
        </section>

        <section aria-label="What B-AI can do" className="relative mx-auto h-[440px] w-full max-w-[640px] self-end sm:h-[520px]">
          <Tile className="left-0 top-0 w-[46%] [--d:150ms]" icon={<CodeIcon />} label="Build apps">
            <CodeArt />
          </Tile>
          <Tile className="right-0 top-6 w-[48%] [--d:300ms]" icon={<ReportIcon />} label="Make reports">
            <ReportArt />
          </Tile>
          <Tile className="bottom-8 right-0 w-[34%] [--d:450ms]" icon={<IdeaIcon />} label="Get ideas">
            <IdeaArt />
          </Tile>
          <Laptop />
        </section>
      </div>

      {/* Wood-plank floor */}
      <div aria-hidden="true" className="w-floor absolute inset-x-0 bottom-0 h-32" />
    </main>
  );
}

function Dots({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute h-20 w-28 opacity-60 [background-image:radial-gradient(#9aa3b2_1.4px,transparent_1.6px)] [background-size:14px_14px] ${className}`}
    />
  );
}

function Tile({ className, icon, label, children }: { className: string; icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <figure className={`w-tile absolute ${className}`}>
      <div className="overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5">{children}</div>
      <figcaption className="absolute -left-3 -top-3 flex items-center gap-2">
        <span className="grid size-11 place-items-center rounded-2xl bg-white text-blue-600 shadow-md ring-1 ring-slate-900/5">{icon}</span>
        <span className="sr-only">{label}</span>
      </figcaption>
    </figure>
  );
}

const CODE_LINES = [
  ['#c084fc', 30, '#60a5fa', 40],
  ['#94a3b8', 14, '#34d399', 55],
  ['#94a3b8', 14, '#fbbf24', 36, '#60a5fa', 20],
  ['#94a3b8', 28, '#f472b6', 44],
  ['#c084fc', 30, '#60a5fa', 24],
] as const;

function CodeArt() {
  return (
    <div className="aspect-[4/3] bg-[#0f172a] p-5 pt-6">
      <div className="mb-4 flex gap-1.5">
        <i className="size-2.5 rounded-full bg-red-400" />
        <i className="size-2.5 rounded-full bg-amber-400" />
        <i className="size-2.5 rounded-full bg-emerald-400" />
      </div>
      <div className="space-y-3">
        {CODE_LINES.map((line, i) => (
          <div key={i} className="w-type flex gap-2" style={{ ['--i' as string]: i }}>
            {chunk(line).map(([color, width], j) => (
              <span key={j} className="h-2 rounded-full" style={{ background: color, width: `${width}%` }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function chunk(line: readonly (string | number)[]): [string, number][] {
  const out: [string, number][] = [];
  for (let i = 0; i < line.length; i += 2) out.push([line[i] as string, line[i + 1] as number]);
  return out;
}

const BARS = [42, 68, 54, 86, 64];

function ReportArt() {
  return (
    <div className="aspect-[4/3] p-5 pt-7">
      <div className="mb-3 h-2 w-1/3 rounded-full bg-slate-300" />
      <div className="grid grid-cols-[1fr_1.1fr] gap-4">
        <div className="space-y-1.5">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={`flex gap-1 ${i === 0 ? 'opacity-90' : ''}`}>
              <span className={`h-2.5 flex-1 rounded-sm ${i === 0 ? 'bg-blue-200' : 'bg-slate-100'}`} />
              <span className={`h-2.5 w-1/3 rounded-sm ${i === 0 ? 'bg-blue-200' : 'bg-slate-100'}`} />
            </div>
          ))}
        </div>
        <div className="flex h-full items-end gap-1.5 border-b border-l border-slate-200 pb-0.5 pl-1">
          {BARS.map((h, i) => (
            <span
              key={i}
              className="w-bar flex-1 rounded-t-sm bg-gradient-to-t from-blue-600 to-blue-400"
              style={{ height: `${h}%`, ['--i' as string]: i }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function IdeaArt() {
  return (
    <div className="relative grid aspect-square place-items-center bg-gradient-to-br from-amber-50 via-white to-blue-50">
      <div className="w-glow absolute size-28 rounded-full bg-amber-300/50 blur-2xl" />
      <svg viewBox="0 0 64 64" className="relative w-1/2" aria-hidden="true">
        <path
          d="M32 8a18 18 0 0 0-10.8 32.4c1.8 1.4 2.8 3.4 2.8 5.6v2h16v-2c0-2.2 1-4.2 2.8-5.6A18 18 0 0 0 32 8Z"
          fill="#fde68a"
          stroke="#f59e0b"
          strokeWidth="2.5"
        />
        <path d="M26 54h12M28 59h8" stroke="#64748b" strokeWidth="3" strokeLinecap="round" />
        <path d="M27 34l5-6 5 6" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function Laptop() {
  return (
    <div aria-hidden="true" className="w-laptop absolute bottom-0 left-[4%] w-[62%] [perspective:1200px]">
      <div className="w-float">
        <div className="w-lid mx-auto w-[86%] rounded-t-2xl bg-slate-800 p-[3.5%] pb-[4.5%] shadow-2xl">
          <div className="aspect-[16/10] overflow-hidden rounded-md bg-white">
            <div className="flex h-full">
              <div className="w-1/4 space-y-2 bg-[#eef1f6] p-2">
                <div className="text-[0.6rem] leading-none">
                  <Wordmark />
                </div>
                <div className="h-1.5 w-4/5 rounded-full bg-slate-300" />
                <div className="h-1.5 w-3/5 rounded-full bg-slate-300" />
                <div className="h-1.5 w-4/6 rounded-full bg-slate-300" />
              </div>
              <div className="flex flex-1 flex-col items-center justify-center gap-2 p-3">
                <div className="flex items-center gap-1.5">
                  <BMark size={14} />
                  <span className="h-2 w-20 rounded-full bg-slate-700" />
                </div>
                <div className="w-screen-type flex h-6 w-4/5 items-center rounded-lg bg-slate-100 px-2">
                  <span className="w-caret h-2.5 w-px bg-blue-600" />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="relative h-3 rounded-b-xl bg-gradient-to-b from-slate-300 to-slate-400 shadow-lg">
          <div className="absolute left-1/2 top-0 h-1 w-1/6 -translate-x-1/2 rounded-b-md bg-slate-500/50" />
        </div>
      </div>
      <div className="w-shadow mx-auto mt-3 h-3 w-4/5 rounded-[50%] bg-slate-900/20 blur-md" />
    </div>
  );
}
