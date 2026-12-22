// Black icons for the grey badges on the welcome tiles, drawn after the mockup.
const box = { width: '62%', height: '62%' } as const;

export function CodeBadge() {
  return (
    <svg viewBox="0 0 64 64" style={box} aria-hidden="true" fill="none" stroke="#111" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 18 6 32l14 14M44 18l14 14-14 14M37 12 27 52" />
    </svg>
  );
}

export function ReportBadge() {
  return (
    <svg viewBox="0 0 64 64" style={box} aria-hidden="true" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {/* Document */}
      <path d="M8 6h18l6 6v26H8Z" fill="#fff" />
      <path d="M26 6v6h6M13 16h12M13 21h14M13 26h9" />
      {/* Magnifier */}
      <circle cx="22" cy="40" r="8" fill="#fff" />
      <path d="m17.5 40 3 3 5-6M16 46l-7 8" strokeWidth="3.5" />
      {/* Monitor with chart */}
      <rect x="30" y="14" width="30" height="24" rx="2" fill="#fff" />
      <path d="M45 38v8M38 48h14" />
      <path d="M35 32l6-6 5 4 9-10" />
      <path d="M51 20h4v4" />
      <path d="M36 35v-1M41 35v-4M46 35v-2M51 35v-6" strokeWidth="2.5" />
    </svg>
  );
}

export function BookBulbBadge() {
  return (
    <svg viewBox="0 0 64 64" style={box} aria-hidden="true" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {/* Rays */}
      <path d="M32 3v5M18 8l3 4M46 8l-3 4M12 18l4 2M52 18l-4 2" />
      {/* Bulb */}
      <path d="M32 12a11 11 0 0 0-6.5 19.8c1.2.9 1.8 2.2 1.8 3.6V38h9.4v-2.6c0-1.4.6-2.7 1.8-3.6A11 11 0 0 0 32 12Z" fill="#111" />
      <path d="M29 30l3-5 3 5" stroke="#fff" strokeWidth="2.2" />
      {/* Open book */}
      <path d="M4 36c10-3 19-2 28 4 9-6 18-7 28-4v20c-10-3-19-2-28 4-9-6-18-7-28-4Z" fill="#111" />
      <path d="M32 40v20" stroke="#fff" strokeWidth="2" />
      <path d="M9 41c7-1.5 13-1 19 2M9 47c7-1.5 13-1 19 2M36 43c6-3 12-3.5 19-2M36 49c6-3 12-3.5 19-2" stroke="#fff" strokeWidth="1.6" />
    </svg>
  );
}
