"use client";

import { useCallback, useSyncExternalStore } from "react";

// Answers to a written question that are not sent yet, kept on the student's
// own device: going to another question, closing the page or a phone that
// reloads the page when the camera opens must not lose them. Not on the
// server, so they stay on the phone or computer they were made on.

export type WrittenDraft = {
  /** Typed answers, by question id. */
  texts: Record<string, string>;
  /** Addresses of the photos taken, already uploaded. */
  photos: string[];
  /** The student chose to type rather than write on paper. */
  typing: boolean;
};

const PREFIX = "written-answer:";
/** Left this long, a draft is from a set nobody is coming back to. */
const KEEP_MS = 120 * 24 * 60 * 60 * 1000;
const EMPTY: WrittenDraft = { texts: {}, photos: [], typing: false };

/** What each key last held, so an unchanged draft is the same object each time. */
const seen = new Map<string, { raw: string | null; draft: WrittenDraft }>();
/** Drafts a browser would not store (private browsing, no space left). */
const unsaved = new Map<string, WrittenDraft>();
const listeners = new Set<() => void>();

function parse(raw: string | null): WrittenDraft {
  if (!raw) return EMPTY;
  try {
    const d = JSON.parse(raw) as Partial<WrittenDraft>;
    return {
      texts: Object.fromEntries(Object.entries(d.texts ?? {}).filter(([, v]) => typeof v === "string")),
      photos: Array.isArray(d.photos) ? d.photos.filter((p) => typeof p === "string") : [],
      typing: d.typing === true,
    };
  } catch {
    return EMPTY;
  }
}

function read(key: string): WrittenDraft {
  const held = unsaved.get(key);
  if (held) return held;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {}
  const last = seen.get(key);
  if (last && last.raw === raw) return last.draft;
  const draft = parse(raw);
  seen.set(key, { raw, draft });
  return draft;
}

function write(key: string, draft: WrittenDraft) {
  const empty = !draft.typing && draft.photos.length === 0 && Object.values(draft.texts).every((v) => !v);
  try {
    if (empty) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ ...draft, at: Date.now() }));
    unsaved.delete(key);
  } catch {
    unsaved.set(key, draft);
  }
  for (const listener of listeners) listener();
}

function clearOld() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PREFIX)) continue;
      const at = Number((JSON.parse(localStorage.getItem(key) ?? "{}") as { at?: number }).at);
      if (!(Date.now() - at < KEEP_MS)) localStorage.removeItem(key);
    }
  } catch {}
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) clearOld();
  listeners.add(listener);
  // The same set open in another tab.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * The draft for one question, and a way to change it. `change` is given the
 * draft as it stands at that moment, so an upload that ends while the student
 * is typing overwrites nothing.
 */
export function useWrittenDraft(studentId: string, questionKey: string) {
  const key = `${PREFIX}${studentId}:${questionKey}`;
  const draft = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => EMPTY
  );
  const change = useCallback((next: (draft: WrittenDraft) => WrittenDraft) => write(key, next(read(key))), [key]);
  const saved = useSyncExternalStore(
    subscribe,
    () => !unsaved.has(key),
    () => true
  );
  return { draft, change, saved };
}
