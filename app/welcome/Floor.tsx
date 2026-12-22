// Grey wooden floor: long boards, grain from SVG noise, darker toward the wall.
const SEAMS = [26, 60, 104, 160, 230];
const JOINTS: [number, number, number][] = [
  [420, 0, 26], [1500, 0, 26], [900, 26, 60], [2000, 26, 60], [300, 60, 104], [1300, 60, 104],
  [700, 104, 160], [1800, 104, 160], [200, 160, 230], [1150, 160, 230], [2200, 160, 230], [600, 230, 300], [1650, 230, 300],
];

export function Floor() {
  return (
    <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 2400 300" preserveAspectRatio="xMidYMin slice">
      <defs>
        <filter id="fl-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.0018 0.11" numOctaves="4" seed="7" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.42  0 0 0 0 0.44  1.3 1.3 1.3 0 -1.05" />
        </filter>
        <linearGradient id="fl-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.28" />
          <stop offset="0.25" stopColor="#000" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <rect width="2400" height="300" fill="#96989b" />
      <rect width="2400" height="300" filter="url(#fl-grain)" />
      <g stroke="#5f6164" strokeOpacity="0.55">
        {SEAMS.map((y) => (
          <line key={y} x1="0" x2="2400" y1={y} y2={y} strokeWidth={1 + y / 120} />
        ))}
        {JOINTS.map(([x, y1, y2]) => (
          <line key={`${x}-${y1}`} x1={x} x2={x + (x - 1200) * 0.08} y1={y1} y2={y2} strokeWidth="1.5" />
        ))}
      </g>
      <rect width="2400" height="300" fill="url(#fl-shade)" />
    </svg>
  );
}
