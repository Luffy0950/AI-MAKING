import Link from 'next/link';
import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import { Wordmark } from '@/components/icons';
import { Floor } from './Floor';
import { Laptop } from './Laptop';
import { CodeArt, IdeaArt, SheetArt } from './TileArt';
import { BookBulbBadge, CodeBadge, ReportBadge } from './Badges';

export const metadata: Metadata = { title: 'Welcome to B-AI' };

// The page is laid out on the mockup's own 1280 x 720 grid: u(10) is 10 mockup pixels, scaled to the screen.
const u = (n: number) => `calc(${n} * var(--u))`;

export default function WelcomePage() {
  return (
    <main className="welcome relative min-h-screen overflow-hidden bg-white text-[#0d1912]">
      {/* Phones: the words first, the picture below. */}
      <div className="px-6 pt-10 md:hidden">
        <Words size={0.62} />
      </div>

      <div className="welcome-stage">
        <div className="welcome-floor">
          <Floor />
        </div>
        <div className="welcome-canvas welcome-top" aria-hidden="true">
          <Backdrop />
        </div>
        <div className="welcome-canvas">
          <Dots style={{ left: u(33), top: u(37) }} />
          <Dots style={{ left: u(676), top: u(532) }} />

          <div className="absolute hidden md:block" style={{ left: u(28), top: u(152) }}>
            <Words size={1} />
          </div>

          <section aria-label="What B-AI can do">
            <Tile left={427} top={76} width={320} height={410} delay={150} badge={<CodeBadge />} label="Build apps and code">
              <div className="absolute overflow-hidden" style={{ left: u(20), top: u(60), width: u(253), height: u(310) }}>
                <CodeArt />
              </div>
            </Tile>
            <Tile left={678} top={76} width={312} height={410} delay={300} badge={<ReportBadge />} label="Make reports and charts">
              <div className="absolute" style={{ left: u(20), top: u(66), width: u(275), height: u(320) }}>
                <SheetArt />
              </div>
            </Tile>
            <Tile left={928} top={76} width={332} height={384} delay={450} badge={<BookBulbBadge />} label="Get ideas and guides">
              <div className="absolute overflow-hidden rounded-r-[calc(28*var(--u))]" style={{ left: u(20), top: u(62), width: u(312), height: u(306) }}>
                <IdeaArt />
              </div>
            </Tile>
          </section>

          <div className="absolute" style={{ left: u(712), top: u(272), width: u(548) }}>
            <Laptop />
          </div>
        </div>
      </div>
    </main>
  );
}

function Words({ size }: { size: number }) {
  const s = (n: number) => (size === 1 ? u(n) : `${(n * size) / 16}rem`);
  return (
    <div className="w-rise">
      <h1>
        <Wordmark className="block leading-[0.8]" style={{ fontSize: s(158), fontStretch: "100%" }} />
        <span
          className="mt-[0.2em] block font-display leading-[0.82] font-black tracking-tight [font-stretch:100%]"
          style={{ fontSize: s(74) }}
        >
          WEBSITE
        </span>
        <span className="block font-display leading-[0.95] font-normal tracking-tight [font-stretch:100%]" style={{ fontSize: s(68) }}>
          BUILDERS
        </span>
      </h1>
      <Link
        href="/login"
        className="mt-[1.7em] inline-block bg-gradient-to-b from-[#2f9bff] to-[#0047d9] bg-clip-text font-display font-black text-transparent [font-stretch:115%] drop-shadow-[0_2px_1px_rgba(0,0,0,0.2)] transition hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        style={{ fontSize: s(30), marginTop: size === 1 ? u(80) : '1.6rem' }}
      >
        LOG IN
      </Link>
    </div>
  );
}

function Backdrop() {
  return (
    <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 1280 720" preserveAspectRatio="none">
      <defs>
        <radialGradient id="wb-glow" cx="0.62" cy="0.62" r="0.5">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* The big curve across the top right */}
      <path d="M560 0 C 760 40, 860 10, 1000 0 Z" fill="#e9e9e9" />
      <path d="M980 0 C 900 120, 1060 120, 1280 70 L1280 0 Z" fill="#cfcfcf" opacity="0.7" />
      <path d="M760 0 C 840 60, 930 40, 1010 0 Z" fill="#ffffff" />
      <rect width="1280" height="720" fill="url(#wb-glow)" />
    </svg>
  );
}

function Dots({ style }: { style: CSSProperties }) {
  return (
    <div
      aria-hidden="true"
      className="absolute [background-image:radial-gradient(#3b3b3b_1px,transparent_1.3px)] opacity-80"
      style={{ ...style, width: u(24), height: u(24), backgroundSize: `${u(8)} ${u(8)}` }}
    />
  );
}

function Tile({
  left,
  top,
  width,
  height,
  delay,
  badge,
  label,
  children,
}: {
  left: number;
  top: number;
  width: number;
  height: number;
  delay: number;
  badge: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <figure
      className="w-tile absolute"
      style={{ left: u(left), top: u(top), width: u(width), height: u(height), ['--d' as string]: `${delay}ms` }}
    >
      <div
        className="absolute inset-x-0 bottom-0 rounded-[calc(30*var(--u))] bg-gradient-to-b from-[#f2f2f2] to-[#c9c9c9] shadow-[0_calc(10*var(--u))_calc(24*var(--u))_rgba(0,0,0,0.18)]"
        style={{ top: u(24) }}
      />
      {children}
      <div
        className="absolute top-0 left-0 grid place-items-center rounded-[calc(22*var(--u))] bg-gradient-to-br from-[#e6e6e6] to-[#b9b9b9] shadow-[0_calc(6*var(--u))_calc(14*var(--u))_rgba(0,0,0,0.25)]"
        style={{ width: u(107), height: u(100) }}
      >
        {badge}
      </div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}
