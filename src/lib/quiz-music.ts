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

/** bass: MIDI note of the chord's root, low. */
type Chord = { bass: number };

// E minor, two bars to a chord, with B major pulling back to the start.
const EM = { bass: 40 };
const C = { bass: 36 };
const AM = { bass: 45 };
const B = { bass: 35 };
const CHORDS: Chord[] = [EM, EM, C, C, AM, AM, B, B, EM, EM, C, C, AM, AM, B, B];

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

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

    // Bass on every beat.
    for (let k = 0; k < 4; k++) tone(barStep + k * 4, 2.5, chord.bass, 0.22, 0.15, [1, 0, 0.33, 0, 0.2]);

    // A plucked note bouncing between the root and its octave, every eighth.
    for (let k = 0; k < 8; k++) {
      tone(barStep + k * 2, 1.2, chord.bass + 24 + (k % 2) * 12, 0.2, 0.06, [1, 0.6, 0.35, 0.2]);
    }
  }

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

  // A kick and a clock tick-tock on every beat.
  for (let bar = 0; bar < CHORDS.length; bar++) {
    const b = bar * STEPS_PER_BAR;
    [0, 4, 8, 12].forEach((s, k) => {
      kick(b + s);
      tick(b + s, k % 2 === 0 ? 1900 : 1400, 0.45);
    });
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
