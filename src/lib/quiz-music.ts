/**
 * Background music for the live quiz, written here as notes and synthesised
 * in the browser - so there is no audio file to download on a phone, and no
 * one else's track to license. The tune is original to this portal.
 *
 * renderQuizMusic() returns one seamless loop as raw samples. It is plain
 * arithmetic with no browser APIs, so it can also be run in Node to listen to
 * the result (write the samples to a WAV file).
 */

/** Low on purpose: background music, and half the samples to make. */
export const MUSIC_SAMPLE_RATE = 22050;

const BPM = 138;
const STEPS_PER_BAR = 16; // sixteenth notes

/**
 * bass: MIDI note of the low pulse. third: 3 (minor) or 4 (major) semitones.
 * held: the two notes the trembling "strings" hold over the bar, climbing
 * through the loop to wind the tension up.
 */
type Chord = { bass: number; third: 3 | 4; held: [number, number] };

// E minor, with a B major turnaround (and an F major lurch) for suspense.
const CHORDS: Chord[] = [
  { bass: 40, third: 3, held: [67, 71] }, // Em
  { bass: 40, third: 3, held: [67, 71] },
  { bass: 36, third: 4, held: [67, 72] }, // C
  { bass: 36, third: 4, held: [67, 72] },
  { bass: 45, third: 3, held: [69, 72] }, // Am
  { bass: 45, third: 3, held: [69, 72] },
  { bass: 35, third: 4, held: [71, 75] }, // B
  { bass: 35, third: 4, held: [71, 75] },
  { bass: 40, third: 3, held: [67, 71] }, // Em
  { bass: 40, third: 3, held: [67, 71] },
  { bass: 41, third: 4, held: [72, 77] }, // F
  { bass: 41, third: 4, held: [72, 77] },
  { bass: 45, third: 3, held: [72, 76] }, // Am
  { bass: 45, third: 3, held: [72, 76] },
  { bass: 35, third: 4, held: [75, 78] }, // B
  { bass: 35, third: 4, held: [75, 78] },
];

/** The nervous running figure, in semitones above the chord's root. "T" is its third. */
const OSTINATO: (number | "T")[] = [0, 12, 7, 12, 0, 12, "T", 12, 0, 12, 7, 12, 0, 12, "T", 7];

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Same noise every time, so the loop sounds the same on every phone. */
function noiseSource(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 31 - 1;
  };
}

export function renderQuizMusic(sampleRate = MUSIC_SAMPLE_RATE): Float32Array<ArrayBuffer> {
  const stepSec = 60 / BPM / 4;
  const stepLen = Math.round(stepSec * sampleRate);
  const length = stepLen * STEPS_PER_BAR * CHORDS.length;
  const out = new Float32Array(length);
  const TAU = Math.PI * 2;

  // Anything ringing past the end wraps round to the start, so the join
  // between one pass and the next cannot be heard.
  const add = (i: number, v: number) => {
    out[i % length] += v;
  };

  /**
   * A pitched note. The waveforms are a few sine harmonics rather than hard
   * squares, which alias into hiss at this sample rate.
   */
  const tone = (
    startStep: number,
    lengthSteps: number,
    midi: number,
    amp: number,
    decay: number,
    harmonics: number[],
    /** Fade in this long, in seconds, and tremble at the speed of the beat. */
    swell = 0
  ) => {
    const start = startStep * stepLen;
    const dur = Math.round(lengthSteps * stepLen);
    const tail = Math.round(0.03 * sampleRate);
    const attack = Math.round((swell || 0.006) * sampleRate);
    const w = (TAU * freq(midi)) / sampleRate;
    for (let n = 0; n < dur + tail; n++) {
      let env = Math.exp(-n / sampleRate / decay);
      if (n < attack) env *= n / attack;
      if (n >= dur) env *= 1 - (n - dur) / tail;
      if (swell) env *= 0.65 + 0.35 * Math.cos((TAU * n) / stepLen);
      let v = 0;
      for (let h = 0; h < harmonics.length; h++) v += harmonics[h] * Math.sin(w * (h + 1) * n);
      add(start + n, v * env * amp);
    }
  };

  for (let bar = 0; bar < CHORDS.length; bar++) {
    const chord = CHORDS[bar];
    const barStep = bar * STEPS_PER_BAR;

    // Bass: a tight pulse on every eighth note, leaning on the beat.
    for (let k = 0; k < 8; k++) {
      tone(barStep + k * 2, 1.2, chord.bass, k % 2 === 0 ? 0.26 : 0.18, 0.1, [1, 0, 0.33, 0, 0.2]);
    }

    // The running sixteenths that make it feel like the clock is going.
    const root = chord.bass + 24;
    OSTINATO.forEach((step, k) => {
      const midi = root + (step === "T" ? chord.third : step);
      tone(barStep + k, 0.8, midi, k % 4 === 0 ? 0.17 : 0.12, 0.045, [1, 0.6, 0.35, 0.2]);
    });

    // Strings trembling on two held notes, every other bar.
    if (bar % 2 === 0) {
      for (const m of chord.held) tone(barStep, 2 * STEPS_PER_BAR - 0.5, m, 0.09, 30, [1, 0.5, 0.33, 0.25], 0.12);
    }
  }

  // Drums.
  const noise = noiseSource(20261223);
  const kick = (step: number) => {
    const start = step * stepLen;
    const dur = Math.round(0.22 * sampleRate);
    let phase = 0;
    for (let n = 0; n < dur; n++) {
      const t = n / sampleRate;
      phase += (TAU * (48 + 110 * Math.exp(-t / 0.03))) / sampleRate;
      const fade = n > dur - 100 ? (dur - n) / 100 : 1;
      add(start + n, Math.sin(phase) * Math.exp(-t / 0.1) * 0.35 * fade);
    }
  };
  const snare = (step: number, amp: number) => {
    const start = step * stepLen;
    const dur = Math.round(0.14 * sampleRate);
    let prev = 0;
    for (let n = 0; n < dur; n++) {
      const t = n / sampleRate;
      const r = noise();
      const hp = r - prev; // a crude high-pass: keeps it a snap, not a rumble
      prev = r;
      const body = Math.sin((TAU * 190 * n) / sampleRate) * Math.exp(-t / 0.035) * 0.5;
      add(start + n, (hp * 0.5 * Math.exp(-t / 0.04) + body) * amp);
    }
  };
  /** A woodblock-like tick, high or low, for the tick-tock. */
  const tick = (step: number, hz: number, amp: number) => {
    const start = step * stepLen;
    const dur = Math.round(0.04 * sampleRate);
    for (let n = 0; n < dur; n++) {
      const t = n / sampleRate;
      const v = Math.sin((TAU * hz * n) / sampleRate) + 0.4 * Math.sin((TAU * hz * 2.76 * n) / sampleRate);
      add(start + n, v * Math.exp(-t / 0.007) * amp);
    }
  };

  const lastBar = CHORDS.length - 1;
  for (let bar = 0; bar < CHORDS.length; bar++) {
    const b = bar * STEPS_PER_BAR;
    for (const s of [0, 4, 8, 12]) kick(b + s);
    for (let s = 0; s < STEPS_PER_BAR; s += 2) tick(b + s, s % 4 === 0 ? 1900 : 1400, 0.3);
    if (bar >= lastBar - 1) {
      // A drum roll swelling into the top of the loop.
      const steps = bar === lastBar ? 16 : 8;
      for (let k = 0; k < steps; k++) {
        const s = (k * STEPS_PER_BAR) / steps;
        const swell = (bar - (lastBar - 1) + k / steps) / 2;
        snare(b + s, 0.06 + 0.22 * swell);
      }
    } else {
      snare(b + 4, 0.2);
      snare(b + 12, 0.2);
    }
  }

  // Level it: bring the average up, then round off the few loud peaks (where
  // a kick lands on a bass note) so the busy middle is not left too quiet on a
  // phone speaker. The player sets the actual volume.
  let sum = 0;
  for (let i = 0; i < length; i++) sum += out[i] * out[i];
  const rms = Math.sqrt(sum / length);
  const scale = rms > 0 ? 0.22 / rms : 1;
  for (let i = 0; i < length; i++) out[i] = 0.9 * Math.tanh(out[i] * scale);
  return out;
}
