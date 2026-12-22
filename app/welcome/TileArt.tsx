// Pictures inside the welcome tiles, drawn in code so they stay sharp and can move.

type Tok = [string, string];
const W = '#e8edf2'; // plain text
const S = '#ffb454'; // strings
const V = '#9ad4ff'; // variables
const C = '#8b949e'; // comments
const K = '#ffffff'; // keywords and arrows

const CODE: Tok[][] = [
  [[S, "  'role_id'"], [K, '      => '], [V, '$role']],
  [[S, "  'resource_id'"], [K, '  => '], [V, '$reso']],
  [[V, 'is->rule_exists( '], [V, '$resource_details[']],
  [[W, ' ( '], [V, '$access'], [K, ' == '], [S, 'false'], [W, ' ) {']],
  [[C, ' // Remove the rule as there is curr']],
  [[V, ' $details'], [W, '['], [S, "'access'"], [W, '] = !'], [V, '$access'], [W, ';']],
  [[V, ' $this->_sql->delete'], [W, '( '], [S, "'acl_rules'"], [W, ', $d']],
  [[W, 'lse {']],
  [[C, ' // Update the rule with the new acc']],
  [[V, ' $this->_sql->update'], [W, '( '], [S, "'acl_rules'"], [W, ', a']],
  [[W, '']],
  [[W, 'ach( '], [V, '$this->rules'], [K, ' as '], [V, '$key'], [K, '=>'], [V, '$rule'], [W, ' ) {']],
  [[W, 'if ( '], [V, '$details'], [W, '['], [S, "'role_id'"], [W, '] == '], [V, '$rule'], [W, "['r"]],
  [[W, '   if ( '], [V, '$access'], [K, ' == '], [S, 'false'], [W, ' ) {']],
  [[W, '     unset( '], [V, '$this->rules'], [W, '[ '], [V, '$key'], [W, ' ]']],
  [[W, '   } else {']],
  [[V, '     $this->rules'], [W, '[ '], [V, '$key'], [W, " ]['access"]],
  [[W, '   }']],
  [[W, '}']],
];

export function CodeArt() {
  return (
    <div className="h-full w-full bg-[#090c10] font-mono whitespace-pre" style={{ fontSize: 'calc(12.6 * var(--u))', lineHeight: 1.3, padding: 'calc(4 * var(--u)) 0' }}>
      {CODE.map((line, i) => (
        <div key={i} className="w-type" style={{ ['--i' as string]: i }}>
          {line.map(([color, text], j) => (
            <span key={j} style={{ color }}>
              {text}
            </span>
          ))}
          {line.length === 1 && line[0][1] === '' ? ' ' : null}
        </div>
      ))}
    </div>
  );
}

const ROWS = 11;
const BARS = [
  ['#e53935', 38],
  ['#fb8c00', 52],
  ['#43a047', 44],
  ['#fdd835', 66],
  ['#1e88e5', 30],
  ['#43a047', 80],
] as const;

export function SheetArt() {
  return (
    <div className="h-full w-full [perspective:calc(900*var(--u))]">
      <div className="mx-auto h-full w-full origin-left [transform:rotateY(-14deg)]">
        {/* Screen */}
        <div className="relative h-[72%] w-full rounded-[calc(6*var(--u))] bg-[#111] p-[calc(5*var(--u))] shadow-[0_calc(8*var(--u))_calc(18*var(--u))_rgba(0,0,0,0.35)]">
          <div className="flex h-full w-full flex-col overflow-hidden bg-white">
            <div className="h-[9%] bg-[#1e7b45]" />
            <div className="flex h-[7%] items-center gap-[3%] bg-[#e9f2ec] px-[3%]">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i} className="h-[45%] w-[7%] rounded-sm bg-[#9fbfa9]" />
              ))}
            </div>
            <div className="h-[4%] bg-[#1e7b45]/80" />
            <div className="flex flex-1 gap-[3%] p-[3%]">
              <div className="flex w-[52%] flex-col justify-between">
                {Array.from({ length: ROWS }, (_, i) => (
                  <div key={i} className="flex gap-[4%]">
                    <span className="h-[calc(5*var(--u))] w-[40%]" style={{ background: i % 3 === 1 ? '#7e57c2' : '#bdbdbd' }} />
                    <span className="h-[calc(5*var(--u))] w-[25%] bg-[#e0e0e0]" />
                    <span className="h-[calc(5*var(--u))] w-[20%]" style={{ background: i % 4 === 2 ? '#7e57c2' : '#e0e0e0' }} />
                  </div>
                ))}
              </div>
              <div className="flex flex-1 items-end gap-[6%] border-b border-l border-[#cfcfcf] px-[4%]">
                {BARS.map(([color, h], i) => (
                  <span key={i} className="w-bar flex-1" style={{ background: color, height: `${h}%`, ['--i' as string]: i }} />
                ))}
              </div>
            </div>
          </div>
        </div>
        {/* Stand */}
        <div className="mx-auto h-[14%] w-[16%] bg-gradient-to-r from-[#e8e8e8] via-white to-[#d0d0d0]" />
        <div className="mx-auto h-[3%] w-[44%] rounded-full bg-gradient-to-b from-white to-[#cfcfcf] shadow-md" />
      </div>
    </div>
  );
}

// One jigsaw piece outline, repeated as the background.
const PIECE =
  'M0 0h22c-4-10 16-10 12 0h22v22c10-4 10 16 0 12v22H34c4 10-16 10-12 0H0V34c-10 4-10-16 0-12Z';

export function IdeaArt() {
  return (
    <svg viewBox="0 0 312 306" className="h-full w-full" aria-hidden="true">
      <defs>
        <pattern id="ia-puzzle" width="56" height="56" patternUnits="userSpaceOnUse">
          <rect width="56" height="56" fill="#ededed" />
          <path d={PIECE} fill="none" stroke="#d2d2d2" strokeWidth="1.4" />
        </pattern>
        <radialGradient id="ia-bulb" cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#c9f3ff" />
          <stop offset="1" stopColor="#38bde6" />
        </radialGradient>
        <radialGradient id="ia-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#7fe0ff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#7fe0ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ia-skin" x1="0" x2="1">
          <stop offset="0" stopColor="#f1c7ad" />
          <stop offset="1" stopColor="#d99f82" />
        </linearGradient>
      </defs>
      <rect width="312" height="306" fill="url(#ia-puzzle)" />
      {/* Head in profile, facing right */}
      <path
        d="M70 300c4-30-2-48-18-70-20-28-26-58-18-90C46 84 92 46 152 44c66-2 118 40 126 102 4 30-2 46 14 66 6 8 0 14-10 16l-10 2c2 14 0 26-8 32-8 6-24 4-34 8-8 4-6 20-4 30"
        fill="none"
        stroke="#2c8796"
        strokeWidth="7"
        strokeLinecap="round"
      />
      {/* Light rays */}
      <g className="ia-rays" stroke="#2fb3d9" strokeWidth="8" strokeLinecap="round">
        <path d="M156 52v26M96 76l16 18M216 76l-16 18M76 134h22M214 134h22M100 186l14-10M212 186l-14-10" />
      </g>
      <circle cx="156" cy="140" r="70" fill="url(#ia-glow)" className="ia-glow" />
      {/* Bulb */}
      <path d="M156 92a40 40 0 0 0-24 72c5 4 8 10 8 16v6h32v-6c0-6 3-12 8-16a40 40 0 0 0-24-72Z" fill="url(#ia-bulb)" />
      <path d="M140 150l8-14 8 14 8-14 8 14" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" />
      {/* The last puzzle piece, being put in place */}
      <g className="ia-piece">
        <path d="M150 196h16c-3-8 14-8 11 0h17v14c8-3 8 12 0 9v15h-44Z" fill="#ffffff" stroke="#d6d6d6" strokeWidth="1.5" />
        {/* Hand */}
        <path
          d="M196 208c10-6 22-8 30-4l40 18c10 5 14 16 10 26l-8 20c-4 10-14 14-24 12l-48-10c-8-2-12-10-8-16 2-4 8-6 14-6l10 1-24-8c-8-3-10-11-5-16 3-3 8-3 13-2Z"
          fill="url(#ia-skin)"
        />
        <path d="M200 222l24 8M206 238l18 4" stroke="#c4886c" strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}
