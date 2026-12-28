// The drawings behind the pages: every piece original, drawn as flat shapes
// with no gradients or ids, so any number can sit on one page. Each returns
// an SVG group centred on (0,0), sized in its own comment, for the caller to
// place. Which design uses which is in designs.tsx.

const FIFTHS = [0, 72, 144, 216, 288];

/* ------------------------------ Chinese New Year ------------------------------ */

/** A plum blossom, about 24 across. */
export function Blossom({ petal = "#F48AA4", heart = "#FFD36B" }: { petal?: string; heart?: string }) {
  return (
    <g>
      {FIFTHS.map((a) => (
        <path key={a} d="M0 0C-7 -3 -7.5 -11.5 0 -12.5C7.5 -11.5 7 -3 0 0Z" fill={petal} transform={`rotate(${a})`} />
      ))}
      {FIFTHS.map((a) => (
        <g key={a} transform={`rotate(${a + 36})`}>
          <path d="M0 0V-5" stroke="#fff" strokeOpacity=".8" strokeWidth=".8" />
          <circle cy="-5.6" r="1" fill={heart} />
        </g>
      ))}
      <circle r="2.4" fill={heart} />
    </g>
  );
}

/** One loose petal, about 16 tall. */
export function Petal({ fill = "#F7A8BA" }: { fill?: string }) {
  return (
    <g>
      <path d="M0 8C-7 3 -7 -6 -1.5 -8L0 -6L1.5 -8C7 -6 7 3 0 8Z" fill={fill} />
      <path d="M0 6V-2" stroke="#fff" strokeOpacity=".55" strokeWidth=".9" strokeLinecap="round" />
    </g>
  );
}

/** A round red lantern with a tassel, hanging from (0,0): 60 wide, 104 tall. */
export function Lantern() {
  return (
    <g>
      <path d="M0 0V12" stroke="#C99A2E" strokeWidth="1.6" />
      <rect x="-11" y="11" width="22" height="6" rx="2" fill="#E8B84A" />
      <ellipse cy="38" rx="30" ry="22" fill="#D62B2B" />
      <ellipse cy="38" rx="30" ry="22" fill="none" stroke="#B01D1D" strokeWidth="1" />
      <ellipse cx="-9" cy="32" rx="15" ry="13" fill="#F0564E" fillOpacity=".55" />
      <g fill="none" stroke="#F6C860" strokeOpacity=".75" strokeWidth="1.1">
        <ellipse cy="38" rx="19" ry="22" />
        <ellipse cy="38" rx="7.5" ry="22" />
      </g>
      <rect x="-11" y="59" width="22" height="6" rx="2" fill="#E8B84A" />
      <circle cy="69" r="3" fill="#D62B2B" />
      <g stroke="#D62B2B" strokeWidth="1.6" strokeLinecap="round">
        <path d="M-3.6 73V99M-1.2 73V103M1.2 73V103M3.6 73V99" />
      </g>
      <rect x="-5" y="72" width="10" height="4" rx="1.5" fill="#E8B84A" />
    </g>
  );
}

/** A blossom branch growing up and to the right from (0,0), about 210 by 190. */
export function BlossomBranch() {
  return (
    <g>
      <g fill="none" stroke="#7A4B3A" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-6 6C22 -26 36 -58 74 -84C104 -104 128 -128 148 -172" strokeWidth="8" />
        <path d="M46 -62C40 -92 48 -118 40 -148" strokeWidth="4.5" />
        <path d="M94 -98C128 -98 150 -84 186 -92" strokeWidth="4.5" />
        <path d="M22 -30C52 -26 74 -10 104 -16" strokeWidth="4" />
        <path d="M126 -130C146 -134 160 -128 176 -138" strokeWidth="3" />
      </g>
      {(
        [
          [40, -150, 1.25, 10], [54, -118, 0.95, 40], [34, -96, 1.05, 70], [74, -86, 1.35, 5], [112, -112, 1.1, 30],
          [150, -174, 1.3, 20], [132, -146, 0.9, 60], [178, -140, 1, 12], [188, -94, 1.25, 50], [150, -88, 0.95, 0],
          [106, -18, 1.2, 25], [70, -14, 0.95, 64], [28, -34, 1.05, 36],
        ] as const
      ).map(([x, y, s, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
          <Blossom petal={i % 3 === 0 ? "#F06C8C" : i % 3 === 1 ? "#F48AA4" : "#F9B3C2"} />
        </g>
      ))}
      {(
        [[48, -134], [120, -138], [164, -156], [170, -96], [90, -26], [58, -72], [160, -132]] as const
      ).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.4" fill="#E2476B" />
      ))}
    </g>
  );
}

/* --------------------------------- Hari Raya --------------------------------- */

const WEAVE = [0, 1, 2, 3, 4];

/** A woven ketupat hanging from (0,0): about 58 wide, 96 tall. */
export function Ketupat({ light = "#A6D36A", dark = "#4F9A3B" }: { light?: string; dark?: string }) {
  return (
    <g>
      <path d="M0 0V12" stroke="#C9A23A" strokeWidth="1.6" />
      <path d="M0 11C-5 6 -5 1 0 1C5 1 5 6 0 11Z" fill="none" stroke={dark} strokeWidth="2" />
      <g transform="translate(0 40) rotate(45)">
        <rect x="-20" y="-20" width="40" height="40" rx="3" fill={light} />
        {WEAVE.flatMap((r) =>
          WEAVE.map((c) =>
            (r + c) % 2 ? (
              <rect key={`${r}${c}`} x={-20 + c * 8} y={-20 + r * 8} width="8" height="8" rx="1.2" fill={dark} />
            ) : null
          )
        )}
        <g stroke="#2F6B25" strokeOpacity=".35" strokeWidth=".8">
          {[1, 2, 3, 4].map((n) => (
            <path key={n} d={`M${-20 + n * 8} -20V20M-20 ${-20 + n * 8}H20`} />
          ))}
        </g>
        <rect x="-20" y="-20" width="40" height="40" rx="3" fill="none" stroke="#2F6B25" strokeWidth="1.2" />
      </g>
      <path d="M-3 66C-10 76 -7 86 -14 95L-7 94C-1 86 -3 76 1 67Z" fill={light} stroke="#2F6B25" strokeOpacity=".5" strokeWidth=".8" />
      <path d="M3 66C10 76 7 86 14 95L7 94C1 86 3 76 -1 67Z" fill={dark} stroke="#2F6B25" strokeOpacity=".5" strokeWidth=".8" />
    </g>
  );
}

const STAR = "M0 -10L2.6 -3.4L9.5 -3.1L4.1 1.3L5.9 8.1L0 4.3L-5.9 8.1L-4.1 1.3L-9.5 -3.1L-2.6 -3.4Z";

/** A five-pointed star, about 20 across. */
export function Star({ fill = "#EDBE4B" }: { fill?: string }) {
  return <path d={STAR} fill={fill} stroke={fill} strokeWidth="1.5" strokeLinejoin="round" />;
}

/** A crescent, open to the right, about 24 across. */
export function Crescent({ fill = "#EDBE4B" }: { fill?: string }) {
  return <path d="M5 -11.2A12 12 0 1 0 5 11.2A9.6 9.6 0 1 1 5 -11.2Z" fill={fill} />;
}

/** A lamp's flame, its foot at (0,0), about 22 tall. */
export function Flame() {
  return (
    <g>
      <circle cy="-10" r="22" fill="#FFC44D" fillOpacity=".16" />
      <circle cy="-10" r="13" fill="#FFC44D" fillOpacity=".22" />
      <path d="M0 1C-7 -3 -6 -11 0 -22C6 -11 7 -3 0 1Z" fill="#FF9A2E" />
      <path d="M0 0C-3.6 -3 -3 -7 0 -13C3 -7 3.6 -3 0 0Z" fill="#FFE58A" />
    </g>
  );
}

/** A pelita, the bamboo oil lamp of the last nights before Raya, standing on (0,0): 20 wide, `h` tall. */
export function Pelita({ h = 70 }: { h?: number }) {
  return (
    <g>
      <rect x="-10" y={-h} width="20" height={h} rx="2.5" fill="#B9A24A" />
      <rect x="-10" y={-h} width="7" height={h} rx="2.5" fill="#D6C370" />
      {Array.from({ length: Math.max(1, Math.floor(h / 30)) }, (_, i) => (
        <rect key={i} x="-11.5" y={-18 - i * 30} width="23" height="4" rx="2" fill="#8C7A30" />
      ))}
      <ellipse cy={-h} rx="10" ry="3.2" fill="#6E5F24" />
      <rect x="-3" y={-h - 8} width="6" height="8" rx="1.5" fill="#5B5B5B" />
      <g className="festive-flame" style={{ transformOrigin: `0px ${-h - 8}px` }}>
        <g transform={`translate(0 ${-h - 8})`}>
          <Flame />
        </g>
      </g>
    </g>
  );
}

/* --------------------------------- Deepavali --------------------------------- */

/** A marigold, about 20 across. */
export function Marigold({ fill = "#F59A23", inner = "#FFC44D" }: { fill?: string; inner?: string }) {
  return (
    <g>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <circle key={a} cy="-6.4" r="3.9" fill={fill} transform={`rotate(${a})`} />
      ))}
      <circle r="6" fill={fill} />
      {[20, 92, 164, 236, 308].map((a) => (
        <circle key={a} cy="-3.4" r="2.5" fill={inner} transform={`rotate(${a})`} />
      ))}
      <circle r="2.2" fill="#E07C12" />
    </g>
  );
}

/** A mango leaf hanging from (0,0), 26 tall. */
export function MangoLeaf() {
  return (
    <g>
      <path d="M0 0C-6.5 6 -6.5 17 0 27C6.5 17 6.5 6 0 0Z" fill="#3F8F4A" />
      <path d="M0 1V25" stroke="#8CCB7B" strokeWidth="1" />
    </g>
  );
}

/** A clay lamp, lit, standing on (0,0): 64 wide, 50 tall. */
export function Diya({ bowl = "#C4552D", band = "#F6C04D" }: { bowl?: string; band?: string }) {
  return (
    <g>
      <g className="festive-flame" style={{ transformOrigin: "0px -23px" }}>
        <g transform="translate(0 -23)">
          <Flame />
        </g>
      </g>
      <path d="M-32 -24C-28 -4 -14 0 0 0C14 0 28 -4 32 -24C18 -18 -18 -18 -32 -24Z" fill={bowl} />
      <path d="M-32 -24C-18 -18 18 -18 32 -24C18 -28 -18 -28 -32 -24Z" fill="#8E3A1C" />
      <path d="M-27 -13C-14 -6 14 -6 27 -13" fill="none" stroke={band} strokeWidth="2.2" />
      {[-18, -9, 0, 9, 18].map((x) => (
        <circle key={x} cx={x} cy={-4.6 - (Math.abs(x) / 18) ** 2 * 2.4} r="1.7" fill={band} />
      ))}
    </g>
  );
}

/** A flower kolam for the ground under the lamps, centred, 200 across. */
export function Kolam() {
  const eighths = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g>
      {eighths.map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d="M0 -44C-24 -62 -16 -90 0 -99C16 -90 24 -62 0 -44Z" fill="#D9488B" />
          <path d="M0 -54C-13 -66 -9 -82 0 -88C9 -82 13 -66 0 -54Z" fill="#F7B733" />
        </g>
      ))}
      {eighths.map((a) => (
        <g key={a} transform={`rotate(${a + 22.5})`}>
          <path d="M0 -30C-15 -42 -11 -62 0 -70C11 -62 15 -42 0 -30Z" fill="#6C4BB6" />
          <circle cy="-80" r="4" fill="#2FA39A" />
        </g>
      ))}
      <circle r="38" fill="#2FA39A" />
      <circle r="38" fill="none" stroke="#fff" strokeWidth="2.4" strokeDasharray="1 7" strokeLinecap="round" />
      {eighths.map((a) => (
        <path key={a} d="M0 -6C-9 -14 -7 -26 0 -31C7 -26 9 -14 0 -6Z" fill="#FFE0A3" transform={`rotate(${a})`} />
      ))}
      <circle r="7" fill="#E8542F" />
    </g>
  );
}

/* -------------------------------- Hari Merdeka ------------------------------- */

/** The bunga raya, Malaysia's national flower, about 76 across. */
export function Hibiscus({ petal = "#E0263A" }: { petal?: string }) {
  return (
    <g>
      {FIFTHS.map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d="M0 0C-20 -8 -22 -30 -10 -37C-4 -41 0 -36 2 -38C12 -40 22 -24 0 0Z" fill={petal} />
          <path d="M0 -6C-5 -16 -5 -25 -3 -31M0 -6C4 -15 6 -22 6 -29" fill="none" stroke="#A81226" strokeOpacity=".5" strokeWidth="1.1" />
        </g>
      ))}
      <circle r="7" fill="#9E1024" />
      <path d="M0 0C8 -4 18 -12 27 -25" fill="none" stroke="#F7C6CC" strokeWidth="3.4" strokeLinecap="round" />
      {([[19, -17], [23, -15], [22, -23], [27, -20], [26, -28], [31, -25], [30, -31]] as const).map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="2.3" fill="#FFD23F" />
      ))}
    </g>
  );
}

/** A hibiscus leaf from (0,0) upwards, 46 tall. */
export function Leaf({ fill = "#2E8B57" }: { fill?: string }) {
  return (
    <g>
      <path d="M0 0C-18 -10 -18 -34 0 -48C18 -34 18 -10 0 0Z" fill={fill} />
      <path d="M0 -2V-42M0 -14L-8 -22M0 -14L8 -22M0 -26L-6 -33M0 -26L6 -33" fill="none" stroke="#BFE3CC" strokeOpacity=".7" strokeWidth="1.2" />
    </g>
  );
}

/** A firework at its widest, about 100 across. */
export function Firework({ a = "#FFCC00", b = "#E0263A" }: { a?: string; b?: string }) {
  return (
    <g strokeLinecap="round">
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 30})`}>
          <path d={i % 2 ? "M0 -16V-34" : "M0 -14V-42"} stroke={i % 2 ? b : a} strokeWidth="2.6" />
          <circle cy={i % 2 ? -40 : -48} r="2.4" fill={i % 2 ? b : a} />
        </g>
      ))}
    </g>
  );
}

/* --------------------------------- Normal day --------------------------------- */

/** Line drawings from the classroom, each about 30 across, in the current colour. */
export const DOODLES: React.ReactNode[] = [
  // An atom.
  <g key="atom">
    <ellipse rx="14" ry="5.4" />
    <ellipse rx="14" ry="5.4" transform="rotate(60)" />
    <ellipse rx="14" ry="5.4" transform="rotate(120)" />
    <circle r="2" fill="currentColor" />
  </g>,
  // A conical flask.
  <g key="flask">
    <path d="M-4 -14H4M-3 -14V-4L-11 11C-12 13 -11 14 -9 14H9C11 14 12 13 11 11L3 -4V-14" />
    <path d="M-7.5 5H7.5" />
    <circle cx="-2" cy="9.5" r="1.2" />
    <circle cx="3.5" cy="8.6" r=".9" />
  </g>,
  // A light bulb.
  <g key="bulb">
    <path d="M-4.5 8C-4.5 4 -9.5 2 -9.5 -4.5A9.5 9.5 0 0 1 9.5 -4.5C9.5 2 4.5 4 4.5 8Z" />
    <path d="M-4 11.5H4M-2.5 14.5H2.5M-3 -3L0 0L3 -3M0 0V8" />
  </g>,
  // A ringed planet.
  <g key="planet">
    <circle r="8.5" />
    <path d="M-7.6 3.8C-13 6.6 -15.6 8.4 -14.8 9.6C-13.4 11.6 -3.6 7.6 4 2.6C11.4 -2.2 16.2 -7.4 14.8 -9.4C14 -10.6 11 -9.8 6.8 -7.6" transform="rotate(8)" />
  </g>,
  // A pencil.
  <g key="pencil" transform="rotate(40)">
    <path d="M-3.6 -14H3.6V8L0 15L-3.6 8ZM-3.6 -9.5H3.6M-3.6 8H3.6M0 -9.5V8" />
  </g>,
  // An open book.
  <g key="book">
    <path d="M0 -7C-4 -10.5 -9 -11 -14 -10V8C-9 7 -4 7.5 0 11C4 7.5 9 7 14 8V-10C9 -11 4 -10.5 0 -7ZM0 -7V11" />
    <path d="M-10.5 -5.5C-8 -5.8 -5.6 -5.2 -3.6 -4M-10.5 -.5C-8 -.8 -5.6 -.2 -3.6 1M10.5 -5.5C8 -5.8 5.6 -5.2 3.6 -4M10.5 -.5C8 -.8 5.6 -.2 3.6 1" />
  </g>,
  // A horseshoe magnet.
  <g key="magnet" transform="rotate(-20)">
    <path d="M-11 -12V1A11 11 0 0 0 11 1V-12H5V1A5 5 0 0 1 -5 1V-12ZM-11 -7H-5M5 -7H11" />
  </g>,
  // A leaf.
  <g key="leaf" transform="rotate(25)">
    <path d="M0 14C-11 6 -11 -6 0 -14C11 -6 11 6 0 14ZM0 14V-7M0 6L-5.5 1M0 6L5.5 1M0 -.5L-4.4 -4.8M0 -.5L4.4 -4.8" />
  </g>,
];
