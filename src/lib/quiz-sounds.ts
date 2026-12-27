/**
 * The two sounds a player's phone makes when an answer is revealed in the
 * live quiz: a cheering crowd for a right one, a drooping trombone for a
 * wrong one. Synthesised here like the music (quiz-music.ts), so there is
 * nothing to download and nobody's recording to license.
 *
 * Plain arithmetic with no browser APIs, so both can be rendered in Node to
 * listen to (write the samples to a WAV file).
 */

export type QuizSound = "right" | "wrong";

export const SOUND_SAMPLE_RATE = 22050;

const TAU = Math.PI * 2;
const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function renderQuizSound(sound: QuizSound): Float32Array<ArrayBuffer> {
  return sound === "right" ? renderCheer() : renderSad();
}

/** Random numbers that come out the same every time, so the sound does too. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** A resonant band-pass filter: lets through what is near `hz`. */
function bandPass(hz: number, q: number) {
  const w = (TAU * hz) / SOUND_SAMPLE_RATE;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b = alpha / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x: number) => {
    const y = b * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/** Scales the loudest moment to `peak`. */
function level(out: Float32Array<ArrayBuffer>, peak: number) {
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < out.length; i++) out[i] *= peak / max;
  return out;
}

/** "Yeaaah!": a few bright notes going up, over voices, a roar and clapping. */
function renderCheer(): Float32Array<ArrayBuffer> {
  const sr = SOUND_SAMPLE_RATE;
  const length = Math.round(2.2 * sr);
  const out = new Float32Array(length);
  const random = seeded(7);

  // Up the chord of C and stay there.
  [72, 76, 79, 84].forEach((midi, k) => {
    const start = Math.round(k * 0.085 * sr);
    const decay = k === 3 ? 0.5 : 0.16;
    const w = (TAU * freq(midi)) / sr;
    for (let n = 0; start + n < length; n++) {
      const env = Math.min(1, n / (0.005 * sr)) * Math.exp(-n / sr / decay);
      if (n > 200 && env < 0.001) break;
      const v = Math.sin(w * n) + 0.5 * Math.sin(2 * w * n) + 0.25 * Math.sin(3 * w * n);
      out[start + n] += v * env * 0.2;
    }
  });

  // The crowd: each voice starts a moment apart, swoops up and falls away.
  // One buzzing source for all of them, shaped into an open "aah" below.
  const voices = Array.from({ length: 14 }, () => ({
    start: random() * 0.22,
    hz: 190 + random() * 260,
    end: 1.3 + random() * 0.6,
    wobble: 4 + random() * 3,
    phase: random(),
  }));
  const throat = [bandPass(750, 5), bandPass(1250, 7), bandPass(2700, 8)];
  const roar = bandPass(1100, 0.7);
  for (let n = 0; n < length; n++) {
    const t = n / sr;
    let buzz = 0;
    for (const v of voices) {
      const age = t - v.start;
      if (age < 0 || age > v.end) continue;
      const swoop = 0.75 + 0.4 * Math.min(1, age / 0.18) - 0.25 * (age / v.end);
      v.phase += (v.hz * swoop * (1 + 0.02 * Math.sin(TAU * v.wobble * age))) / sr;
      v.phase -= Math.floor(v.phase);
      const env = Math.min(1, age / 0.07) * Math.min(1, (v.end - age) / 0.6);
      buzz += (2 * v.phase - 1) * env;
    }
    const crowd = throat[0](buzz) + 0.8 * throat[1](buzz) + 0.35 * throat[2](buzz);
    const swell = Math.min(1, t / 0.2) * Math.min(1, (length / sr - t) / 1.1);
    out[n] += crowd * 0.26 + roar(random() * 2 - 1) * swell * 0.13;
  }

  // Clapping, thinning out as it goes.
  for (let c = 0; c < 46; c++) {
    const start = Math.round((0.12 + random() ** 1.4 * 1.75) * sr);
    const clap = bandPass(1000 + random() * 1100, 1.6);
    const amp = 0.25 + random() * 0.35;
    for (let n = 0; n < 0.05 * sr && start + n < length; n++) {
      out[start + n] += clap(random() * 2 - 1) * Math.exp(-n / sr / 0.011) * amp;
    }
  }
  return level(out, 0.9);
}

/** "Wah, wah, wah, waaah": a muted trombone going down, the last note sagging. */
function renderSad(): Float32Array<ArrayBuffer> {
  const sr = SOUND_SAMPLE_RATE;
  const notes = [
    { midi: 58, at: 0, len: 0.3 },
    { midi: 57, at: 0.33, len: 0.3 },
    { midi: 56, at: 0.66, len: 0.3 },
    { midi: 55, at: 0.99, len: 0.95 },
  ];
  const length = Math.round(2.05 * sr);
  const out = new Float32Array(length);
  notes.forEach(({ midi, at, len }, k) => {
    const last = k === notes.length - 1;
    const start = Math.round(at * sr);
    const dur = Math.round(len * sr);
    let phase = 0;
    for (let n = 0; n < dur; n++) {
      const t = n / sr;
      const p = n / dur;
      // The last note wavers, and droops a tone as it dies.
      const bend = last ? 0.35 * Math.sin(TAU * 5.5 * t) * Math.min(1, t / 0.25) - 2 * p * p : -0.3 * p;
      phase += (TAU * freq(midi + bend)) / sr;
      // The hand opening and closing over the bell: "w-ah".
      const open = Math.sin(Math.PI * Math.min(1, p * (last ? 1.15 : 1.05))) ** 0.8;
      let v = 0;
      for (let h = 1; h <= 9; h++) {
        const hz = h * freq(midi);
        const bright = Math.exp(-(((hz - (350 + 900 * open)) / 520) ** 2));
        v += Math.sin(phase * h) * (bright + (h <= 2 ? 0.35 : 0.04));
      }
      const env = Math.min(1, t / 0.03) * Math.min(1, (dur - n) / (0.08 * sr)) * (last ? 1 - 0.55 * p : 1);
      out[start + n] += v * env * (0.35 + 0.65 * open);
    }
  });
  return level(out, 0.85);
}
