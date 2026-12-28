// Turns a phone photo of a student's working into a scan: finds the sheet of
// paper, straightens it, and makes it black writing on white. All of it runs
// on the phone, on plain pixel arrays, before anything is uploaded; what is
// around the paper (a table, a hand, a face) never leaves the phone.
//
// The canvas side (reading the file, drawing, saving the JPEG) is in
// photo-scan-canvas.ts, so everything here can be tested without a browser.

export type Point = [x: number, y: number];
/** Corners in reading order: top left, top right, bottom right, bottom left. */
export type Quad = [Point, Point, Point, Point];
export type Pixels = { width: number; height: number; data: Uint8ClampedArray };

export const wholeQuad = (w: number, h: number): Quad => [[0, 0], [w, 0], [w, h], [0, h]];

const next = (i: number) => (i + 1) % 4;

function quadArea(q: Quad): number {
  let s = 0;
  for (let i = 0; i < 4; i++) s += q[i][0] * q[next(i)][1] - q[next(i)][0] * q[i][1];
  return Math.abs(s) / 2;
}

/** Whether the corners make a usable shape: not crossed over, and not a sliver. */
export function isUsableQuad(q: Quad, width: number, height: number): boolean {
  for (let i = 0; i < 4; i++) {
    const [a, b, c] = [q[i], q[(i + 1) % 4], q[(i + 2) % 4]];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) <= 0) return false;
  }
  return quadArea(q) > width * height * 0.01;
}

/** The corners after the picture is turned a quarter clockwise. `height` is the height before turning. */
export function turnQuad(q: Quad, height: number): Quad {
  const [a, b, c, d] = q.map(([x, y]): Point => [height - y, x]);
  return [d, a, b, c];
}

// ---- finding the paper ----------------------------------------------------

/** Long side of the copy the paper is looked for in. */
export const FIND_EDGE = 320;

type Blob = { pixels: number[]; sides: number };

/** Largest (or smallest) value within r pixels, in each direction. */
function spread(a: Float32Array, w: number, h: number, r: number, pick: (p: number, q: number) => number) {
  const across = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = a[y * w + x];
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) v = pick(v, a[y * w + k]);
      across[y * w + x] = v;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = across[y * w + x];
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) v = pick(v, across[k * w + x]);
      out[y * w + x] = v;
    }
  }
  return out;
}

/** Every patch brighter than the threshold that is big enough to be the sheet. */
function brightBlobs(v: Float32Array, w: number, h: number, threshold: number): Blob[] {
  const n = w * h;
  const seen = new Uint8Array(n);
  const blobs: Blob[] = [];
  for (let start = 0; start < n; start += 7) {
    if (seen[start] || v[start] <= threshold) continue;
    const pixels = [start];
    seen[start] = 1;
    const edge = [0, 0, 0, 0];
    const visit = (i: number) => {
      if (!seen[i] && v[i] > threshold) {
        seen[i] = 1;
        pixels.push(i);
      }
    };
    for (let at = 0; at < pixels.length; at++) {
      const i = pixels[at];
      const x = i % w;
      const y = (i - x) / w;
      if (x === 0) edge[0]++;
      else visit(i - 1);
      if (x === w - 1) edge[1]++;
      else visit(i + 1);
      if (y === 0) edge[2]++;
      else visit(i - w);
      if (y === h - 1) edge[3]++;
      else visit(i + w);
    }
    if (pixels.length < n * 0.08 || pixels.length > n * 0.95) continue;
    const sides = edge.filter((count, k) => count > (k < 2 ? h : w) * 0.05).length;
    blobs.push({ pixels, sides });
  }
  return blobs;
}

/** A line u = a*t + b through the points, little moved by ones far off it (a torn edge, a finger). */
function fitLine(points: Point[]): [a: number, b: number] | null {
  if (points.length < 8) return null;
  let weights = points.map(() => 1);
  let a = 0;
  let b = 0;
  for (let round = 0; round < 12; round++) {
    let [s, st, su, stt, stu] = [0, 0, 0, 0, 0];
    points.forEach(([t, u], i) => {
      const q = weights[i];
      s += q;
      st += q * t;
      su += q * u;
      stt += q * t * t;
      stu += q * t * u;
    });
    const det = s * stt - st * st;
    if (Math.abs(det) < 1e-6) return null;
    a = (s * stu - st * su) / det;
    b = (su - a * st) / s;
    weights = points.map(([t, u]) => 1 / Math.max(1, Math.abs(u - a * t - b)));
  }
  return [a, b];
}

/** The four-sided shape that fits a patch: a line along each side, and where they cross. */
function quadAround(pixels: number[], w: number, h: number): Quad {
  const left = new Int32Array(h).fill(-1);
  const right = new Int32Array(h).fill(-1);
  const top = new Int32Array(w).fill(-1);
  const bottom = new Int32Array(w).fill(-1);
  const far = { tl: [Infinity, 0, 0], tr: [-Infinity, 0, 0], br: [-Infinity, 0, 0], bl: [Infinity, 0, 0] };
  for (const i of pixels) {
    const x = i % w;
    const y = (i - x) / w;
    if (left[y] < 0 || x < left[y]) left[y] = x;
    if (x > right[y]) right[y] = x;
    if (top[x] < 0 || y < top[x]) top[x] = y;
    if (y > bottom[x]) bottom[x] = y;
    if (x + y < far.tl[0]) far.tl = [x + y, x, y];
    if (x - y > far.tr[0]) far.tr = [x - y, x, y];
    if (x + y > far.br[0]) far.br = [x + y, x, y];
    if (x - y < far.bl[0]) far.bl = [x - y, x, y];
  }
  const corners = [far.tl, far.tr, far.br, far.bl].map((c): Point => [c[1], c[2]]) as Quad;

  // Leave out the ends of each side, where corners are rounded or dog-eared.
  const along = (edge: Int32Array, from: number, to: number) => {
    const trim = Math.abs(to - from) * 0.06;
    const points: Point[] = [];
    for (let t = Math.ceil(Math.min(from, to) + trim); t <= Math.max(from, to) - trim; t++) {
      if (edge[t] >= 0) points.push([t, edge[t]]);
    }
    return fitLine(points);
  };
  const [tl, tr, br, bl] = corners;
  const l = along(left, tl[1], bl[1]);
  const r = along(right, tr[1], br[1]);
  const t = along(top, tl[0], tr[0]);
  const b = along(bottom, bl[0], br[0]);
  if (!l || !r || !t || !b) return corners;

  const cross = (side: [number, number], level: [number, number]): Point => {
    const y = (level[0] * side[1] + level[1]) / (1 - level[0] * side[0]);
    return [side[0] * y + side[1], y];
  };
  const fitted: Quad = [cross(l, t), cross(r, t), cross(r, b), cross(l, b)];
  const near = ([x, y]: Point) => x > -w * 0.1 && x < w * 1.1 && y > -h * 0.1 && y < h * 1.1;
  return fitted.every(near) ? fitted : corners;
}

/** How much of the patch lies in the quad, allowing a pixel and a half at the sides. */
function countInside(pixels: number[], w: number, q: Quad): number {
  const sides = q.map((a, i) => {
    const b = q[next(i)];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    return { a, dx, dy, slack: -1.5 * Math.hypot(dx, dy) };
  });
  let n = 0;
  for (const i of pixels) {
    const x = i % w;
    const y = (i - x) / w;
    if (sides.every(({ a, dx, dy, slack }) => dx * (y - a[1]) - dy * (x - a[0]) >= slack)) n++;
  }
  return n;
}

/**
 * Whether the corners could be a sheet seen at an angle: opposite sides nearly
 * parallel. A shadow falling across a page cuts off its lit half at a slant,
 * which would otherwise pass for a sheet and lose the working in the shade.
 */
function isSheetShaped(q: Quad): boolean {
  const slant = (a: Point, b: Point, c: Point, d: Point) => {
    const turn = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(d[1] - c[1], d[0] - c[0]));
    return Math.min(turn, 2 * Math.PI - turn);
  };
  return slant(q[0], q[1], q[3], q[2]) < 0.42 && slant(q[0], q[3], q[1], q[2]) < 0.42;
}

/**
 * The corners of the sheet in a small copy of the photo (long side FIND_EDGE),
 * or null when nothing in it clearly looks like one: then the whole photo is
 * kept, because a wrong guess could cut off a line of working.
 *
 * Paper is brighter and less coloured than what it lies on, so the photo is
 * cut at many brightness levels and the patch that is most like a four-sided
 * sheet wins, larger ones first.
 */
export function findPaper({ width: w, height: h, data }: Pixels): Quad | null {
  const n = w * h;
  const paper = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    const low = Math.min(r, g, b);
    paper[i] = low - 0.9 * (Math.max(r, g, b) - low);
  }
  // Writing and ruled lines would split the sheet up: fill them in first.
  const filled = spread(spread(paper, w, h, 4, Math.max), w, h, 4, Math.min);
  const sorted = Float32Array.from(filled).sort();

  let best: { score: number; quad: Quad } | null = null;
  for (let level = 0.05; level < 0.9; level += 0.025) {
    for (const { pixels, sides } of brightBlobs(filled, w, h, sorted[Math.floor(level * n)])) {
      if (sides > 3) continue;
      const quad = quadAround(pixels, w, h);
      if (!isSheetShaped(quad)) continue;
      const inside = countInside(pixels, w, quad);
      const match = inside / (quadArea(quad) + pixels.length - inside);
      if (match < 0.86) continue;
      const score = match * 2 + (0.35 * pixels.length) / n - 0.06 * sides;
      if (!best || score > best.score) best = { score, quad };
    }
  }
  return best?.quad ?? null;
}

// ---- straightening --------------------------------------------------------

/** The part of the photo inside the quad, pulled out flat. Its long side is at most maxEdge. */
export function flatten(src: Pixels, q: Quad, maxEdge: number): Pixels {
  const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const across = Math.max(length(q[0], q[1]), length(q[3], q[2]));
  const down = Math.max(length(q[0], q[3]), length(q[1], q[2]));
  const scale = Math.min(maxEdge / Math.max(across, down), 1.5);
  const w = Math.max(40, Math.round(across * scale));
  const h = Math.max(40, Math.round(down * scale));

  // The perspective map from the unit square to the quad.
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const [sx, sy] = [x0 - x1 + x2 - x3, y0 - y1 + y2 - y3];
  const [dx1, dx2, dy1, dy2] = [x1 - x2, x3 - x2, y1 - y2, y3 - y2];
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / det;
  const k = (dx1 * sy - sx * dy1) / det;
  const [a, b, d, e] = [x1 - x0 + g * x1, x3 - x0 + k * x3, y1 - y0 + g * y1, y3 - y0 + k * y3];

  const S = src.data;
  const row = src.width * 4;
  const [maxX, maxY] = [src.width - 1.001, src.height - 1.001];
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, j = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++, j += 4) {
      const u = (x + 0.5) / w;
      const z = g * u + k * v + 1;
      const X = Math.min(maxX, Math.max(0, (a * u + b * v + x0) / z - 0.5));
      const Y = Math.min(maxY, Math.max(0, (d * u + e * v + y0) / z - 0.5));
      const xi = X | 0;
      const yi = Y | 0;
      const fx = X - xi;
      const fy = Y - yi;
      const i = yi * row + xi * 4;
      const [p, q1, r, s] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      for (let c = 0; c < 3; c++) {
        out[j + c] = S[i + c] * p + S[i + 4 + c] * q1 + S[i + row + c] * r + S[i + row + 4 + c] * s;
      }
      out[j + 3] = 255;
    }
  }
  return { width: w, height: h, data: out };
}

// ---- black and white ------------------------------------------------------

/**
 * Black writing on white paper, in place. Each point is compared with the
 * paper right around it, so a shadow across the page goes away. How dark the
 * writing is decides where black starts, so pencil comes out readable too.
 * `darker` is for writing that is still too faint.
 */
export function blackAndWhite(image: Pixels, darker = false): void {
  const { width: w, height: h, data: d } = image;
  const n = w * h;
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];

  // The paper's own brightness, on a coarser grid: the page with every stroke
  // filled in from around it. The edge of a shadow stays where it is.
  const cell = Math.max(2, Math.round(Math.max(w, h) / 375));
  const gw = Math.ceil(w / cell);
  const gh = Math.ceil(h / cell);
  const mean = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const [right, bottom] = [Math.min(w, (x + 1) * cell), Math.min(h, (y + 1) * cell)];
      let sum = 0;
      for (let v = y * cell; v < bottom; v++) for (let u = x * cell; u < right; u++) sum += lum[v * w + u];
      mean[y * gw + x] = sum / ((right - x * cell) * (bottom - y * cell));
    }
  }
  const grid = spread(spread(mean, gw, gh, 5, Math.max), gw, gh, 5, Math.min);

  // How bright each point is against its paper: 1 is bare paper.
  const seen = new Uint32Array(101);
  for (let y = 0; y < h; y++) {
    const gy = Math.max(0, Math.min(gh - 1.001, (y + 0.5) / cell - 0.5));
    const y0 = gy | 0;
    const y1 = Math.min(gh - 1, y0 + 1);
    const fy = gy - y0;
    for (let x = 0; x < w; x++) {
      const gx = Math.max(0, Math.min(gw - 1.001, (x + 0.5) / cell - 0.5));
      const x0 = gx | 0;
      const x1 = Math.min(gw - 1, x0 + 1);
      const fx = gx - x0;
      const paper =
        (grid[y0 * gw + x0] * (1 - fx) + grid[y0 * gw + x1] * fx) * (1 - fy) +
        (grid[y1 * gw + x0] * (1 - fx) + grid[y1 * gw + x1] * fx) * fy;
      const i = y * w + x;
      lum[i] = Math.min(1, lum[i] / Math.max(30, paper));
      seen[(lum[i] * 100) | 0]++;
    }
  }

  // The darkness of the writing: the middle of everything clearly not paper.
  let marks = 0;
  for (let k = 0; k < 82; k++) marks += seen[k];
  let ink = 0;
  for (let sum = seen[0]; ink < 81 && sum < marks * 0.4; sum += seen[ink]) ink++;
  const black = Math.min(0.64, Math.max(0.5, marks > n * 0.0005 ? ink / 100 : 0.5)) + (darker ? 0.12 : 0);
  const white = Math.min(darker ? 0.94 : 0.88, black + 0.28);

  for (let i = 0; i < n; i++) {
    const t = Math.min(1, Math.max(0, (lum[i] - black) / (white - black)));
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255 * t * t * (3 - 2 * t);
  }
}

// ---- saving it small ------------------------------------------------------

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function chunk(type: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(body.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < body.length + 8; i++) crc = CRC[(crc ^ out[i]) & 255] ^ (crc >>> 8);
  view.setUint32(body.length + 8, ~crc >>> 0);
  return out;
}

/**
 * A scan as a PNG with four shades of grey, which keeps the strokes smooth:
 * usually 20-60 KB for a page, about a tenth of the same page as a JPEG. A
 * canvas can only save PNGs in full colour, many times larger, so the file is
 * put together here. `deflate` is zlib compression.
 */
export async function toSmallPng(
  { width: w, height: h, data }: Pixels,
  deflate: (raw: Uint8Array<ArrayBuffer>) => Promise<Uint8Array>
): Promise<Uint8Array<ArrayBuffer>> {
  const row = Math.ceil(w / 4) + 1; // the 1 is the row's filter byte: none
  const raw = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const shade = (data[(y * w + x) * 4] + 42) / 85 | 0;
      raw[y * row + 1 + (x >> 2)] |= shade << (6 - 2 * (x & 3));
    }
  }
  const head = new Uint8Array(13);
  const view = new DataView(head.buffer);
  view.setUint32(0, w);
  view.setUint32(4, h);
  head[8] = 2; // bits a pixel; the rest stay 0: greyscale, not interlaced
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", await deflate(raw)),
    chunk("IEND", new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
