"use client";

import { useEffect, useSyncExternalStore } from "react";
import { MUSIC_SAMPLE_RATE, renderQuizMusic } from "@/lib/quiz-music";

/**
 * Plays the live quiz's background music (see quiz-music.ts) on a loop while
 * a question is open, and remembers on this device whether the player wants
 * it.
 *
 * Browsers will not play sound until the page has been tapped. So the first
 * tap anywhere (joining, say) quietly unlocks sound for later; and music that
 * is due but still not allowed waits for the next tap ("waiting"), such as
 * the player tapping an answer.
 */

/** "idle": switched on, but nothing is due to play right now. */
export type MusicStatus = "off" | "idle" | "waiting" | "playing";
export type MusicRole = "player" | "host";

/** Kept low: background music under a quiz, not a song to listen to. */
const VOLUME = 0.22;
const FADE_IN_SEC = 0.5;
const FADE_OUT_SEC = 0.3;

/** Marks the music button, so the tap-to-start listener leaves its taps to it. */
export const MUSIC_BUTTON_ATTR = "data-quiz-music-button";

// ---------------------------------------------------------------------------
// One player per page, shared by whichever component asks for music.

type AudioSession = { type: string };

let ctx: AudioContext | null = null;
let gain: GainNode | null = null;
let source: AudioBufferSourceNode | null = null;
let samples: Float32Array<ArrayBuffer> | null = null;
let wanted = false;
let status: MusicStatus = "off";
let listening = false;
/** Sound has been allowed on this page at least once. */
let unlocked = false;
/** Music is switched on, so the first tap should unlock sound. */
let primed = false;
const statusListeners = new Set<() => void>();

function setStatus(next: MusicStatus) {
  if (status === next) return;
  status = next;
  statusListeners.forEach((l) => l());
}

function getSamples(): Float32Array<ArrayBuffer> {
  if (!samples) samples = renderQuizMusic();
  return samples;
}

function audioSession(): AudioSession | undefined {
  return (navigator as Navigator & { audioSession?: AudioSession }).audioSession;
}

function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  ctx.onstatechange = sync;
  return ctx;
}

/** Brings what is playing in line with what is wanted. */
function sync() {
  if (!wanted) {
    setStatus("off");
    return;
  }
  if (!ctx || ctx.state !== "running") {
    setStatus("waiting");
    listenForTap();
    return;
  }
  unlocked = true;
  if (!source) {
    const data = getSamples();
    const buffer = ctx.createBuffer(1, data.length, MUSIC_SAMPLE_RATE);
    buffer.copyToChannel(data, 0);
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain!);
    source.start();
    const t = ctx.currentTime;
    gain!.gain.cancelScheduledValues(t);
    gain!.gain.setValueAtTime(0, t);
    gain!.gain.linearRampToValueAtTime(VOLUME, t + FADE_IN_SEC);
  }
  stopListening();
  setStatus("playing");
}

/**
 * Starts the music from inside a tap, the only moment a browser allows it.
 * Safe to call when it is already playing.
 */
function kick() {
  const c = ensureContext();
  if (!c) return;
  // iPhones otherwise keep Web Audio silent when the ring switch is off,
  // which looks like a broken button.
  const session = audioSession();
  if (session) session.type = "playback";
  if (c.state !== "running" && !document.hidden) void c.resume().then(sync, () => {});
  sync();
}

/**
 * Lets the page make sound later without a tap, by waking the audio once
 * inside this one, then resting it until a question opens.
 */
function unlock() {
  const c = ensureContext();
  if (!c || unlocked) return;
  void c.resume().then(
    () => {
      unlocked = true;
      if (!wanted) {
        stopListening();
        if (c.state === "running") void c.suspend();
      }
    },
    () => {}
  );
}

function onTap(e: Event) {
  if ((e.target as Element | null)?.closest?.(`[${MUSIC_BUTTON_ATTR}]`)) return;
  if (wanted) kick();
  else if (primed) unlock();
}

const TAP_EVENTS = ["pointerdown", "pointerup", "touchend", "keydown", "click"] as const;

function listenForTap() {
  if (listening) return;
  listening = true;
  for (const ev of TAP_EVENTS) document.addEventListener(ev, onTap, { capture: true, passive: true });
}

function stopListening() {
  if (!listening) return;
  listening = false;
  for (const ev of TAP_EVENTS) document.removeEventListener(ev, onTap, { capture: true });
}

function start() {
  wanted = true;
  // Make the loop now, while the player is reading the screen, so the first
  // tap does not have to wait for it.
  if (!samples) {
    const make = () => {
      if (wanted) getSamples();
    };
    // Safari has no requestIdleCallback.
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(make);
    else setTimeout(make, 200);
  }
  // A page that has already been tapped may start straight away.
  const activated = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
    ?.hasBeenActive;
  if (ctx || activated) kick();
  else sync();
}

function stop() {
  wanted = false;
  if (!primed || unlocked) stopListening();
  const c = ctx;
  const s = source;
  source = null;
  if (c && s && gain) {
    const t = c.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + FADE_OUT_SEC);
    s.stop(t + FADE_OUT_SEC + 0.05);
  }
  // Let the phone go back to treating sound as it normally does.
  const session = audioSession();
  if (session) session.type = "auto";
  setStatus("off");
  // Suspend once faded, so an idle player does not keep the speaker awake.
  setTimeout(() => {
    if (!wanted && c && c.state === "running") void c.suspend();
  }, (FADE_OUT_SEC + 0.1) * 1000);
}

function prime() {
  primed = true;
  if (!unlocked) listenForTap();
}

function unprime() {
  primed = false;
  if (!wanted) stopListening();
}

// A phone in a pocket stops playing, and picks up again when looked at.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (wanted) void ctx.resume().then(sync, () => {});
  });
}

// ---------------------------------------------------------------------------
// The saved choice, per role, so a teacher testing as a player on the same
// computer keeps two separate settings.

const prefKey = (role: MusicRole) => `quizMusic:${role}`;
const prefListeners = new Set<() => void>();

function readPref(role: MusicRole): boolean {
  try {
    return localStorage.getItem(prefKey(role)) !== "off";
  } catch {
    return true;
  }
}

function writePref(role: MusicRole, on: boolean) {
  try {
    localStorage.setItem(prefKey(role), on ? "on" : "off");
  } catch {
    /* private browsing: the choice lasts until the page is closed */
  }
  prefListeners.forEach((l) => l());
}

function subscribePref(listener: () => void) {
  prefListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    prefListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function subscribeStatus(listener: () => void) {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

/**
 * Background music while `active` (a question is open). Returns what is
 * happening and a toggle for the music button (which must carry
 * MUSIC_BUTTON_ATTR).
 */
export function useQuizMusic(role: MusicRole, active: boolean) {
  const on = useSyncExternalStore(
    subscribePref,
    () => readPref(role),
    () => true
  );
  const current = useSyncExternalStore(subscribeStatus, () => status, () => "off" as MusicStatus);

  useEffect(() => {
    if (!on) return;
    prime();
    return unprime;
  }, [on]);

  useEffect(() => {
    if (!active || !on) return;
    start();
    return stop;
  }, [active, on]);

  const toggle = () => {
    if (!on) {
      // Inside the tap, so the browser lets it play at once (or later).
      writePref(role, true);
      if (active) {
        start();
        kick();
      } else unlock();
    } else if (active && current === "waiting") {
      kick();
    } else {
      writePref(role, false);
    }
  };

  const shown: MusicStatus = !on ? "off" : active ? current : "idle";
  return { status: shown, on, toggle };
}
