/**
 * Background music for the live quiz, written here as notes and synthesised
 * in the browser - so there is no audio file to download on a phone, and no
 * one else's track to license. The tune is original to this portal.
 *
 * renderQuizMusic() returns one seamless loop as raw samples. It is plain
 * arithmetic with no browser APIs, so it can also be run in Node to listen to
 * the result (write the samples to a WAV file).
 */

/** Low on purpose: the loop is soft music, and half the samples to make. */
export const MUSIC_SAMPLE_RATE = 22050;

const BPM = 124;
const STEPS_PER_BAR = 16; // sixteenth notes

type Chord = { bass: number; tones: [number, number, number] };

// MIDI note numbers. Bass in octave 2, chord tones around middle C.
const C: Chord = { bass: 36, tones: [60, 64, 67] };
const G: Chord = { bass: 43, tones: [59, 62, 67] };
const Am: Chord = { bass: 45, tones: [60, 64, 69] };
const F: Chord = { bass: 41, tones: [60, 65, 69] };

// Sixteen bars: a bright verse, then a lift, then back round to the start.
const CHORDS: Chord[] = [C, G, Am, F, C, G, F, G, Am, F, C, G, Am, F, G, G];

/** [start step in the bar, MIDI note, length in steps] */
type Note = [number, number, number];
const M1: Note[] = [[0, 76, 3], [3, 79, 3], [6, 76, 2], [8, 72, 4], [12, 74, 4]];
const M2: Note[] = [[0, 74, 3], [3, 71, 3], [6, 74, 2], [8, 79, 6], [14, 77, 2]];
const M5: Note[] = [[0, 81, 2], [2, 79, 2], [4, 76, 4], [8, 72, 2], [10, 76, 2], [12, 79, 4]];
const M6: Note[] = [[0, 77, 2], [2, 76, 2], [4, 72, 4], [8, 69, 4], [12, 72, 4]];
const MELODY: Note[][] = [
  M1,
  M2,
  [[0, 76, 3], [3, 72, 3], [6, 76, 2], [8, 81, 4], [12, 79, 4]],
  [[0, 77, 3], [3, 76, 3], [6, 74, 2], [8, 72, 8]],
  M1,
  M2,
  [[0, 77, 3], [3, 81, 3], [6, 79, 2], [8, 77, 4], [12, 76, 4]],
  [[0, 74, 4], [4, 71, 4], [8, 74, 4], [12, 79, 4]],
  M5,
  M6,
  [[0, 79, 2], [2, 76, 2], [4, 72, 4], [8, 76, 2], [10, 79, 2], [12, 84, 4]],
  [[0, 83, 4], [4, 79, 4], [8, 74, 8]],
  M5,
  M6,
  [[0, 79, 2], [2, 81, 2], [4, 79, 2], [6, 77, 2], [8, 76, 2], [10, 74, 2], [12, 71, 4]],
  [[0, 74, 8]],
];

const BASS_PATTERN = [0, 0, 12, 0, 0, 12, 0, 7]; // eighth notes, semitones above the root
const ARP_PATTERN = [0, 1, 2, 3, 2, 1, 2, 3]; // indices into root, third, fifth, octave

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
    harmonics: number[]
  ) => {
    const start = startStep * stepLen;
    const dur = Math.round(lengthSteps * stepLen);
    const tail = Math.round(0.03 * sampleRate);
    const attack = Math.round(0.006 * sampleRate);
    const w = (TAU * freq(midi)) / sampleRate;
    for (let n = 0; n < dur + tail; n++) {
      let env = Math.exp(-n / sampleRate / decay);
      if (n < attack) env *= n / attack;
      if (n >= dur) env *= 1 - (n - dur) / tail;
      let v = 0;
      for (let h = 0; h < harmonics.length; h++) v += harmonics[h] * Math.sin(w * (h + 1) * n);
      add(start + n, v * env * amp);
    }
  };

  for (let bar = 0; bar < CHORDS.length; bar++) {
    const chord = CHORDS[bar];
    const barStep = bar * STEPS_PER_BAR;

    // Bass: a bouncing eighth-note line, soft-square.
    BASS_PATTERN.forEach((interval, k) => {
      tone(barStep + k * 2, 1.7, chord.bass + interval, 0.32, 0.22, [1, 0, 0.33, 0, 0.2]);
    });

    // Arpeggio: quick plucks running up and down the chord.
    const arpNotes = [...chord.tones, chord.tones[0] + 12].map((m) => m + 12);
    for (let k = 0; k < STEPS_PER_BAR; k++) {
      tone(barStep + k, 1, arpNotes[ARP_PATTERN[k % ARP_PATTERN.length]], 0.1, 0.07, [1, 0.5, 0.3]);
    }

    // Melody: a rounder voice, quieter than the beat.
    for (const [s, m, len] of MELODY[bar]) {
      tone(barStep + s, len - 0.3, m, 0.26, 0.5, [1, 0.25, 0.1]);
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
      add(start + n, Math.sin(phase) * Math.exp(-t / 0.1) * 0.4 * fade);
    }
  };
  const snare = (step: number, amp: number) => {
    const start = step * stepLen;
    const dur = Math.round(0.16 * sampleRate);
    let prev = 0;
    for (let n = 0; n < dur; n++) {
      const t = n / sampleRate;
      const r = noise();
      const hp = r - prev; // a crude high-pass: keeps it a snap, not a rumble
      prev = r;
      const body = Math.sin((TAU * 190 * n) / sampleRate) * Math.exp(-t / 0.035) * 0.5;
      add(start + n, (hp * 0.5 * Math.exp(-t / 0.045) + body) * amp);
    }
  };
  const hat = (step: number, amp: number) => {
    const start = step * stepLen;
    const dur = Math.round(0.05 * sampleRate);
    let p1 = 0;
    let p2 = 0;
    for (let n = 0; n < dur; n++) {
      const r = noise();
      const hp = r - 2 * p1 + p2; // brighter still
      p2 = p1;
      p1 = r;
      add(start + n, hp * 0.25 * Math.exp(-n / sampleRate / 0.012) * amp);
    }
  };

  for (let bar = 0; bar < CHORDS.length; bar++) {
    const b = bar * STEPS_PER_BAR;
    for (const s of [0, 4, 8, 12]) kick(b + s);
    snare(b + 4, 0.3);
    snare(b + 12, 0.3);
    for (const s of [2, 6, 10, 14]) hat(b + s, 1);
    for (const s of [1, 3, 5, 7, 9, 11, 13, 15]) hat(b + s, 0.35);
    // A small fill into the top of the loop.
    if (bar === CHORDS.length - 1) for (const s of [13, 14, 15]) snare(b + s, 0.22);
  }

  // Level it, leaving headroom; the player sets the actual volume.
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const scale = peak > 0 ? 0.9 / peak : 1;
  for (let i = 0; i < length; i++) out[i] *= scale;
  return out;
}
