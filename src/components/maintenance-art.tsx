// The maintenance page's picture: a screen with a progress bar, two gears
// turning, a wrench and a traffic cone. Drawn here rather than loaded as a
// file, so it shows even when nothing else from the server does. The gears
// stop for anyone who has asked their device for less motion.

/** A gear outline as an SVG path: `teeth` flat-topped teeth round a ring. */
function gearPath(cx: number, cy: number, outer: number, inner: number, teeth: number): string {
  const step = (Math.PI * 2) / teeth;
  const points: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    // Root, rise, flat top, fall: a quarter of the step each.
    const corners: [number, number][] = [
      [a, inner],
      [a + step * 0.2, outer],
      [a + step * 0.5, outer],
      [a + step * 0.7, inner],
    ];
    for (const [angle, r] of corners) {
      points.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
    }
  }
  return `M${points.join("L")}Z`;
}

export function MaintenanceArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 220" className={className} role="img" aria-label="The portal is being worked on">
      <style>{`
        .spin { transform-box: fill-box; transform-origin: center; animation: spin 9s linear infinite; }
        .spin-back { transform-box: fill-box; transform-origin: center; animation: spin 6s linear infinite reverse; }
        .fill { animation: fill 3.2s ease-in-out infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fill { 0% { width: 18px; } 70% { width: 118px; } 100% { width: 118px; } }
        @media (prefers-reduced-motion: reduce) { .spin, .spin-back, .fill { animation: none; } }
      `}</style>

      {/* Ground and a soft backdrop. */}
      <ellipse cx="160" cy="196" rx="132" ry="10" fill="#e0f2fe" />
      <circle cx="150" cy="104" r="86" fill="#f0f9ff" />

      {/* The screen. */}
      <rect x="72" y="46" width="164" height="112" rx="12" fill="#ffffff" stroke="#334155" strokeWidth="5" />
      <rect x="146" y="158" width="16" height="22" fill="#334155" />
      <rect x="118" y="178" width="72" height="9" rx="4.5" fill="#334155" />
      {/* Lines of "text" and the progress bar. */}
      <rect x="94" y="72" width="78" height="9" rx="4.5" fill="#bae6fd" />
      <rect x="94" y="90" width="112" height="7" rx="3.5" fill="#e2e8f0" />
      <rect x="94" y="104" width="96" height="7" rx="3.5" fill="#e2e8f0" />
      <rect x="94" y="126" width="120" height="14" rx="7" fill="#e0f2fe" />
      <rect className="fill" x="95" y="127" width="80" height="12" rx="6" fill="#0284c7" />

      {/* Gears over the screen's corner. */}
      <g className="spin">
        <path d={gearPath(236, 58, 40, 31, 10)} fill="#4f46e5" />
        <circle cx="236" cy="58" r="13" fill="#ffffff" />
      </g>
      <g className="spin-back">
        <path d={gearPath(274, 102, 24, 18, 8)} fill="#38bdf8" />
        <circle cx="274" cy="102" r="8" fill="#ffffff" />
      </g>

      {/* Wrench, leaning on the screen. */}
      <g transform="rotate(-38 58 150)">
        <rect x="50" y="118" width="14" height="70" rx="7" fill="#94a3b8" />
        <path d="M40 112 a17 17 0 1 1 34 0 l-8 0 l0 -12 l-18 0 l0 12 z" fill="#94a3b8" />
      </g>

      {/* Traffic cone. */}
      <path d="M262 188 L282 128 L302 188 Z" fill="#f97316" />
      <path d="M270.5 162 L293.5 162 L290 151 L274 151 Z" fill="#ffffff" />
      <rect x="252" y="186" width="60" height="8" rx="3" fill="#ea580c" />

      {/* A little sparkle or two. */}
      <path d="M44 62 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 z" fill="#fbbf24" />
      <path d="M200 20 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" fill="#fbbf24" />
    </svg>
  );
}
