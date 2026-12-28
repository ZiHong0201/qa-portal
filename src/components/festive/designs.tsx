// What each design is made of: the pieces that move, the garland under the
// bar, the drawings in the corners and the wash of colour behind it all.
// Two grounds: "page" is the pale (or, at night, charcoal) page inside the
// portal, "panel" the deep navy or blue side of the login pages.

import type { Design } from "@/lib/seasons";
import type { Piece } from "./scatter";
import {
  Blossom,
  BlossomBranch,
  Crescent,
  DOODLES,
  Diya,
  Firework,
  Hibiscus,
  Kolam,
  Lantern,
  Leaf,
  MangoLeaf,
  Marigold,
  Ketupat,
  Pelita,
  Petal,
  Star,
} from "./art";

export type Ground = "page" | "panel";

type Falling = {
  pieces: Piece[];
  count: number;
  size: [number, number];
  opacity: [number, number];
  color?: string;
};

export type DesignArt = {
  scatter: Record<Ground, Falling>;
  /** A colour wash, as CSS background layers. */
  wash?: Record<Ground, string>;
  /** One repeat of the garland, 160 wide by 46 tall, hung from its top edge. */
  garland?: React.ReactNode;
  /** Hung from the top of the page's side margins: [x offset, drop, scale] each. */
  hanging?: { art: React.ReactNode; w: number; h: number };
  /** Standing in the bottom corners, drawn for the left and mirrored on the right. */
  corner?: { art: React.ReactNode; viewBox: string; mirror?: boolean };
};

/* ------------------------------ moving pieces ------------------------------ */

// One arm: a spoke with two pairs of side branches. Six of them make a flake.
const ARM = "M0 0V-10M0-6.5L-3-9.5M0-6.5L3-9.5M0-3.5L-2-5.5M0-3.5L2-5.5";
const Snowflake = (
  <g fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round">
    {[0, 60, 120, 180, 240, 300].map((a) => (
      <path key={a} d={ARM} transform={`rotate(${a})`} />
    ))}
  </g>
);

const doodles: Piece[] = DOODLES.map((d, i) => ({
  box: 34,
  art: (
    <g key={i} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      {d}
    </g>
  ),
}));

const petals: Piece[] = [
  { box: 18, art: <Petal />, scale: 0.75 },
  { box: 26, art: <Blossom /> },
  { box: 18, art: <Petal fill="#EE7F99" />, scale: 0.8 },
  { box: 18, art: <Petal fill="#FBC4D0" />, scale: 0.65 },
  { box: 26, art: <Blossom petal="#EE6B8A" />, scale: 0.85 },
];

const nightSky = (gold: string, pale: string): Piece[] => [
  { box: 24, art: <Star fill={gold} />, scale: 0.7 },
  { box: 26, art: <Crescent fill={gold} />, scale: 1.25 },
  { box: 24, art: <Star fill={pale} />, scale: 0.5 },
  { box: 24, art: <Star fill={gold} />, scale: 0.9 },
];

const spark = (core: string, halo: string) => (
  <g>
    <circle r="10" fill={halo} fillOpacity=".22" />
    <circle r="5.5" fill={halo} fillOpacity=".45" />
    <circle r="2.6" fill={core} />
  </g>
);
const sparks: Piece[] = [
  { box: 20, art: spark("#FFF3C4", "#FFB02E") },
  { box: 24, art: <Marigold />, scale: 0.95 },
  { box: 20, art: spark("#FFF3C4", "#FF7A3D"), scale: 0.8 },
  { box: 20, art: spark("#FFFFFF", "#FFC94D"), scale: 1.2 },
];

const strip = (fill: string, edge?: string) => (
  <rect x="-4" y="-7" width="8" height="14" rx="1.5" fill={fill} stroke={edge} strokeWidth={edge ? 1 : undefined} />
);
const confetti = (blue: string, white: string, whiteEdge?: string): Piece[] => [
  { box: 16, art: strip("#E0263A") },
  { box: 24, art: <Star fill="#FFCC00" />, scale: 0.95 },
  { box: 16, art: strip(blue) },
  { box: 16, art: <circle r="4.6" fill="#FFCC00" /> },
  { box: 16, art: strip(white, whiteEdge) },
  { box: 16, art: <circle r="4.6" fill="#E0263A" /> },
];

/* --------------------------------- garlands --------------------------------- */

const cord = (color: string) => <path d="M0 3Q80 25 160 3" fill="none" stroke={color} strokeWidth="1.6" />;
/** The height of the cord above at `x` along its 160. */
const dip = (x: number) => 3 + 44 * (x / 160) * (1 - x / 160);

const lanternGarland = (
  <g>
    {cord("#C99A2E")}
    {[20, 60, 100, 140].map((x, i) => (
      <g key={x} transform={`translate(${x} ${dip(x)}) scale(${i % 2 ? 0.27 : 0.33})`}>
        <Lantern />
      </g>
    ))}
    {[0, 40, 80, 120, 160].map((x) => (
      <g key={x} transform={`translate(${x} ${dip(x)}) scale(.38)`}>
        <Blossom />
      </g>
    ))}
  </g>
);

const ketupatGarland = (
  <g>
    {cord("#C9A23A")}
    {[27, 80, 133].map((x, i) => (
      <g key={x} transform={`translate(${x} ${dip(x)}) scale(${i === 1 ? 0.33 : 0.36})`}>
        {i === 1 ? <Ketupat light="#F2D06B" dark="#D79A2B" /> : <Ketupat />}
      </g>
    ))}
    {[0, 53.5, 106.5, 160].map((x, i) => (
      <g key={x} transform={`translate(${x} ${dip(x) + 7}) scale(${i % 3 ? 0.5 : 0.55})`}>
        <path d="M0 -14V-8" stroke="#C9A23A" strokeWidth="2" />
        <Star />
      </g>
    ))}
  </g>
);

const marigoldGarland = (
  <g>
    {[10, 30, 50, 70, 90, 110, 130, 150].map((x) => (
      <g key={x} transform={`translate(${x} ${dip(x) + 3}) scale(${x % 20 ? 0.72 : 0.6})`}>
        <MangoLeaf />
      </g>
    ))}
    {Array.from({ length: 17 }, (_, i) => i * 10).map((x, i) => (
      <g key={x} transform={`translate(${x} ${dip(x) + 1}) scale(.56)`}>
        <Marigold {...(i % 2 ? { fill: "#F8B62B", inner: "#FFE08A" } : { fill: "#EE7D1B", inner: "#FFB347" })} />
      </g>
    ))}
  </g>
);

const FLAGS = ["#E0263A", "#FFFFFF", "#1B3A8F", "#FFCC00"];
const bunting = (
  <g>
    {FLAGS.map((c, i) => {
      const x = 4 + i * 40;
      const [y1, y2] = [dip(x), dip(x + 32)];
      return (
        <path
          key={c}
          d={`M${x} ${y1}L${x + 32} ${y2}L${x + 16} ${(y1 + y2) / 2 + 26}Z`}
          fill={c}
          stroke={c === "#FFFFFF" ? "#9FB0D6" : c}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      );
    })}
    {cord("#1B3A8F")}
  </g>
);

/* --------------------------------- corners --------------------------------- */

const raya = (
  <g>
    {([[26, 96], [62, 74], [98, 58], [134, 44]] as const).map(([x, h]) => (
      <g key={x} transform={`translate(${x} 160)`}>
        <Pelita h={h} />
      </g>
    ))}
  </g>
);

const deepavali = (
  <g>
    <g transform="translate(80 148) scale(.92 .34)">
      <Kolam />
    </g>
    <g transform="translate(80 158) scale(1.1)">
      <Diya />
    </g>
    <g transform="translate(20 178) scale(.74)">
      <Diya bowl="#A83F7C" />
    </g>
    <g transform="translate(140 178) scale(.74)">
      <Diya bowl="#5A3FA0" />
    </g>
  </g>
);

const merdeka = (
  <g>
    {([[60, 118, -62], [70, 112, 24], [26, 128, -20], [100, 128, 66], [48, 100, -8]] as const).map(([x, y, r]) => (
      <g key={`${x}${r}`} transform={`translate(${x} ${y}) rotate(${r}) scale(1.15)`}>
        <Leaf fill={r > 20 ? "#3FA06A" : "#2E8B57"} />
      </g>
    ))}
    <g transform="translate(46 118) rotate(-14) scale(1.12)">
      <Hibiscus />
    </g>
    <g transform="translate(104 136) rotate(20) scale(.78)">
      <Hibiscus petal="#EB4A5C" />
    </g>
  </g>
);

/* --------------------------------- designs --------------------------------- */

export const DESIGN_ART: Record<Design, DesignArt> = {
  everyday: {
    scatter: {
      page: { pieces: doodles, count: 22, size: [26, 46], opacity: [0.3, 0.55], color: "#7FA3CF" },
      panel: { pieces: doodles, count: 20, size: [28, 54], opacity: [0.14, 0.3], color: "#FFFFFF" },
    },
    wash: {
      page: "radial-gradient(60rem 30rem at 0% 0%, rgb(56 189 248 / .14), transparent 70%), radial-gradient(60rem 34rem at 100% 100%, rgb(129 140 248 / .13), transparent 70%)",
      panel: "radial-gradient(40rem 30rem at 100% 0%, rgb(125 211 252 / .16), transparent 70%)",
    },
  },
  cny: {
    scatter: {
      page: { pieces: petals, count: 26, size: [16, 26], opacity: [0.45, 0.8] },
      panel: { pieces: petals, count: 28, size: [16, 28], opacity: [0.65, 1] },
    },
    wash: {
      page: "linear-gradient(180deg, rgb(244 63 94 / .16), rgb(251 191 36 / .07) 45%, transparent 80%)",
      panel: "radial-gradient(44rem 34rem at 60% 0%, rgb(214 43 43 / .62), transparent 72%), radial-gradient(40rem 26rem at 100% 100%, rgb(232 184 74 / .22), transparent 70%)",
    },
    garland: lanternGarland,
    hanging: { art: <Lantern />, w: 64, h: 106 },
    corner: { art: <BlossomBranch />, viewBox: "-8 -192 210 200", mirror: true },
  },
  raya: {
    scatter: {
      page: { pieces: nightSky("#E3AE34", "#7CC79A"), count: 22, size: [16, 26], opacity: [0.5, 0.85] },
      panel: { pieces: nightSky("#FFD56B", "#FFF3CF"), count: 24, size: [14, 26], opacity: [0.55, 0.95] },
    },
    wash: {
      page: "linear-gradient(180deg, rgb(16 185 129 / .17), rgb(250 204 21 / .07) 45%, transparent 80%)",
      panel: "radial-gradient(46rem 36rem at 60% 0%, rgb(5 122 85 / .7), transparent 74%), radial-gradient(36rem 20rem at 50% 100%, rgb(255 196 77 / .18), transparent 70%)",
    },
    garland: ketupatGarland,
    hanging: { art: <Ketupat />, w: 60, h: 98 },
    corner: { art: raya, viewBox: "0 0 160 160", mirror: true },
  },
  merdeka: {
    scatter: {
      page: { pieces: confetti("#1B3A8F", "#FFFFFF", "#9FB0D6"), count: 28, size: [12, 19], opacity: [0.35, 0.65] },
      panel: { pieces: confetti("#6D8DE8", "#FFFFFF"), count: 30, size: [13, 22], opacity: [0.65, 1] },
    },
    wash: {
      page: "linear-gradient(180deg, rgb(37 99 235 / .14), rgb(255 204 0 / .09) 45%, transparent 80%)",
      panel: "radial-gradient(40rem 26rem at 20% 0%, rgb(224 38 58 / .38), transparent 70%), radial-gradient(40rem 26rem at 100% 10%, rgb(255 204 0 / .2), transparent 70%)",
    },
    garland: bunting,
    hanging: { art: <g transform="translate(0 52)"><Firework /></g>, w: 104, h: 104 },
    corner: { art: merdeka, viewBox: "-6 44 160 122", mirror: true },
  },
  deepavali: {
    scatter: {
      page: { pieces: sparks, count: 26, size: [16, 26], opacity: [0.55, 0.9] },
      panel: { pieces: sparks, count: 28, size: [14, 26], opacity: [0.65, 1] },
    },
    wash: {
      page: "linear-gradient(180deg, rgb(168 85 247 / .16), rgb(251 146 60 / .1) 45%, transparent 82%)",
      panel: "radial-gradient(44rem 34rem at 60% 0%, rgb(126 34 160 / .6), transparent 74%), radial-gradient(44rem 24rem at 50% 100%, rgb(245 140 40 / .34), transparent 72%)",
    },
    garland: marigoldGarland,
    hanging: {
      art: (
        <g>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <g key={i} transform={`translate(0 ${10 + i * 15}) scale(.86)`}>
              <Marigold {...(i % 2 ? { fill: "#F8B62B", inner: "#FFE08A" } : { fill: "#EE7D1B", inner: "#FFB347" })} />
            </g>
          ))}
          <g transform="translate(0 106) scale(.8)">
            <MangoLeaf />
          </g>
        </g>
      ),
      w: 26,
      h: 130,
    },
    corner: { art: deepavali, viewBox: "-20 78 200 108" },
  },
  // As the centre had it in December 2026: snow and nothing else on the page.
  christmas: {
    scatter: {
      page: { pieces: [{ box: 22, art: Snowflake }], count: 34, size: [9, 26], opacity: [0.35, 0.85], color: "#8FA6C8" },
      panel: { pieces: [{ box: 22, art: Snowflake }], count: 34, size: [9, 26], opacity: [0.35, 0.85], color: "#FFFFFF" },
    },
  },
  // Only what the admin uploads.
  own: {
    scatter: {
      page: { pieces: [], count: 18, size: [26, 46], opacity: [0.5, 0.75] },
      panel: { pieces: [], count: 18, size: [26, 46], opacity: [0.7, 0.95] },
    },
  },
};
