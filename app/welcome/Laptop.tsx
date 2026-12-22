// The open laptop at the front of the welcome page, at the angle in the mockup.
// Corners are in mockup pixels, measured from the laptop's top-left.
const HL = [23, 328]; // hinge, left
const HR = [398, 216]; // hinge, right
const TR = [438, 11]; // lid top, right
const TL = [163, 93]; // lid top, left
const FR = [538, 246]; // deck front, right
const FL = [93, 360]; // deck front, left

const pt = (p: number[]) => p.join(' ');
const lerp = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// The screen inside the bezel: each corner pulled a little toward the opposite one.
const inset = (p: number[], q: number[], t = 0.035) => lerp(p, q, t);

// Maps the flat drawing (1000 x 600 units) onto the tilted lid.
const lidMatrix = `matrix(${(TR[0] - TL[0]) / 1000} ${(TR[1] - TL[1]) / 1000} ${(HL[0] - TL[0]) / 600} ${(HL[1] - TL[1]) / 600} ${TL[0]} ${TL[1]})`;
// Maps a flat 1000 x 100 drawing onto the keyboard deck.
const deckMatrix = `matrix(${(HR[0] - HL[0]) / 1000} ${(HR[1] - HL[1]) / 1000} ${(FL[0] - HL[0]) / 100} ${(FL[1] - HL[1]) / 100} ${HL[0]} ${HL[1]})`;

export function Laptop() {
  const s1 = inset(TL, HR);
  const s2 = inset(TR, HL);
  const s3 = inset(HR, TL, 0.05);
  const s4 = inset(HL, TR, 0.05);
  return (
    <div aria-hidden="true" className="w-laptop">
      <svg viewBox="0 0 548 400" className="w-float block w-full overflow-visible">
        <defs>
          <linearGradient id="lp-deck" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8b8e94" />
            <stop offset="0.5" stopColor="#a7aab0" />
            <stop offset="1" stopColor="#6f7277" />
          </linearGradient>
          <linearGradient id="lp-edge" x1="0" x2="1">
            <stop offset="0" stopColor="#c9ccd1" />
            <stop offset="1" stopColor="#7d8086" />
          </linearGradient>
          <linearGradient id="lp-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a4a5e" />
            <stop offset="0.45" stopColor="#7d8ea3" />
            <stop offset="0.75" stopColor="#d9b39a" />
            <stop offset="1" stopColor="#c48a6c" />
          </linearGradient>
          <linearGradient id="lp-gloss" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <clipPath id="lp-screen">
            <polygon points={`${pt(s1)} ${pt(s2)} ${pt(s3)} ${pt(s4)}`} />
          </clipPath>
        </defs>

        {/* Shadow on the floor */}
        <ellipse cx="300" cy="392" rx="240" ry="9" fill="#000" opacity="0.28" className="w-shadow" />

        {/* Deck: underside, then top */}
        <polygon points={`${pt(HL)} ${pt(FL)} ${FL[0]} ${FL[1] + 9} ${HL[0]} ${HL[1] + 9}`} fill="#5d6065" />
        <polygon points={`${pt(FL)} ${pt(FR)} ${FR[0]} ${FR[1] + 9} ${FL[0]} ${FL[1] + 9}`} fill="url(#lp-edge)" />
        <polygon points={`${pt(HL)} ${pt(HR)} ${pt(FR)} ${pt(FL)}`} fill="url(#lp-deck)" />
        {/* Ports on the left edge */}
        <g fill="#2b2d31">
          <rect x="52" y="343" width="7" height="3" rx="1.5" transform="rotate(24 55 344)" />
          <rect x="64" y="348" width="7" height="3" rx="1.5" transform="rotate(24 67 349)" />
          <circle cx="80" cy="356" r="1.8" />
        </g>
        {/* Keyboard and trackpad */}
        <g transform={deckMatrix}>
          <rect x="60" y="8" width="720" height="50" rx="2" fill="#2b2d31" />
          {Array.from({ length: 5 }, (_, r) =>
            Array.from({ length: 14 }, (_, c) => (
              <rect key={`${r}-${c}`} x={66 + c * 51} y={10 + r * 9.4} width="45" height="7.4" rx="1" fill="#151619" />
            )),
          )}
          <rect x="300" y="64" width="300" height="32" rx="3" fill="#9a9da3" stroke="#7b7e83" strokeWidth="1" />
        </g>

        {/* Lid: back edge, bezel, then the screen */}
        <polygon points={`${pt(TL)} ${pt(TR)} ${pt(HR)} ${pt(HL)}`} fill="#1b1c1f" stroke="#4a4c51" strokeWidth="2" />
        <g clipPath="url(#lp-screen)">
          <rect x="0" y="0" width="548" height="400" fill="#050608" />
          <g className="lp-wallpaper" transform={lidMatrix}>
            <rect x="-200" y="-100" width="1600" height="900" fill="url(#lp-sky)" />
            <path d="M-200 420 L80 250 L220 330 L420 170 L620 300 L820 200 L1100 340 L1400 260 L1400 800 L-200 800Z" fill="#56677c" opacity="0.9" />
            <path d="M-200 500 L120 360 L300 430 L520 320 L760 450 L980 360 L1400 470 L1400 800 L-200 800Z" fill="#3b4859" />
            <path d="M-200 600 L200 500 L460 560 L700 480 L1000 580 L1400 540 L1400 800 L-200 800Z" fill="#26303c" />
            <path d="M-200 700 L300 620 L620 680 L1400 640 L1400 800 L-200 800Z" fill="#1a2029" />
            {/* Dock */}
            <rect x="120" y="555" width="560" height="28" rx="8" fill="#ffffff" opacity="0.25" />
            {['#ff5f57', '#febc2e', '#28c840', '#1e90ff', '#a46cff', '#ff9f0a', '#34c7f2', '#ffffff'].map((color, i) => (
              <rect key={color} x={135 + i * 66} y="559" width="20" height="20" rx="5" fill={color} opacity="0.9" />
            ))}
          </g>
          <polygon points={`${pt(TL)} ${pt(TR)} ${pt(HR)} ${pt(HL)}`} fill="url(#lp-gloss)" />
        </g>
        {/* Hinge */}
        <line x1={HL[0]} y1={HL[1]} x2={HR[0]} y2={HR[1]} stroke="#3d3f44" strokeWidth="4" strokeLinecap="round" />
      </svg>
    </div>
  );
}
