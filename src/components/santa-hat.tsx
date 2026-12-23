// A Santa hat that sits on a corner over Christmas (lib/seasons): red with a
// soft white fur brim and pom-pom, like the hat on YH Ideal's Christmas logo.
// Decoration only. `id` keeps its gradients apart from another hat's on the
// same page; `className` places it (absolute, with a width and a tilt).

const SPOTS_TOP = [14, 24, 34, 44, 54, 64, 74, 84];
const SPOTS_BOTTOM = [18, 30, 42, 54, 66, 78, 88];

export function SantaHat({ id, className = "" }: { id: string; className?: string }) {
  const red = `${id}-red`;
  const fur = `${id}-fur`;
  const shade = `${id}-shade`;
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 92"
      className={`pointer-events-none overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={red} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F0423A" />
          <stop offset=".55" stopColor="#D21F1F" />
          <stop offset="1" stopColor="#9E1414" />
        </linearGradient>
        <radialGradient id={fur} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".7" stopColor="#F1F3F6" />
          <stop offset="1" stopColor="#D5DAE2" />
        </radialGradient>
        <filter id={shade} x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodColor="#0b1730" floodOpacity=".35" />
        </filter>
      </defs>
      <g filter={`url(#${shade})`}>
        <path d="M16 70 C20 44 38 16 66 10 C82 7 95 15 93 34 C88 27 80 25 74 30 C71 44 76 58 88 70 Z" fill={`url(#${red})`} />
        <path d="M30 62 C34 42 48 22 66 16" stroke="#fff" strokeOpacity=".18" strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cx="93" cy="38" r="9.5" fill={`url(#${fur})`} />
        <g fill={`url(#${fur})`}>
          <rect x="8" y="63" width="86" height="18" rx="9" />
          {SPOTS_TOP.map((x, i) => (
            <circle key={`t${x}`} cx={x} cy={i % 2 ? 64 : 66} r={6 + (i % 3)} />
          ))}
          {SPOTS_BOTTOM.map((x, i) => (
            <circle key={`b${x}`} cx={x} cy={i % 2 ? 79 : 81} r={5 + (i % 2)} />
          ))}
        </g>
      </g>
    </svg>
  );
}
