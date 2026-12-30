"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import {
  remarkSubmission,
  reviewPhotoAnswers,
  reviewSubmission,
  undoPhotoReview,
  undoReview,
  type MarkResult,
} from "@/lib/actions/submissions";
import { markWithClaude } from "@/lib/actions/auto-mark";
import { markedText } from "@/lib/text/marked";

/** How long the Undo stays offered after a mark. */
const UNDO_SECONDS = 10;

type Toast = { key: number; message: string; tone: "ok" | "error"; undoIds?: string[] };

const ToastContext = createContext<(result: MarkResult, offerUndo: boolean) => void>(() => {});

/**
 * Holds the note shown after each mark, with its Undo. It sits above the list
 * rather than in a row because a marked answer's row leaves the list the
 * moment the page refreshes, and the note has to outlive it.
 */
export function MarkingToasts({
  children,
  raised = false,
}: {
  children: React.ReactNode;
  /** Clear of the bar along the bottom of a question answered on paper. */
  raised?: boolean;
}) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [undoing, startUndo] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextKey = useRef(0);

  // The bar along the top is one row on a phone and up to three on a tablet,
  // and a photo of a student's paper stays right under it (globals.css).
  useEffect(() => {
    const bar = document.querySelector("header");
    if (!raised || !bar) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--staff-bar", `${bar.offsetHeight}px`));
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--staff-bar");
    };
  }, [raised]);

  const show = useCallback((result: MarkResult, offerUndo: boolean) => {
    nextKey.current += 1;
    setToast(
      result.ok
        ? {
            key: nextKey.current,
            message: result.message,
            tone: "ok",
            undoIds: offerUndo ? (result.submissionIds ?? [result.submissionId]) : undefined,
          }
        : { key: nextKey.current, message: result.error, tone: "error" }
    );
  }, []);

  // Each new note gets the full time; an error stays a little longer to be read.
  useEffect(() => {
    if (!toast) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setToast((t) => (t?.key === toast.key ? null : t)),
      (toast.tone === "error" ? UNDO_SECONDS + 5 : UNDO_SECONDS) * 1000
    );
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [toast]);

  function undo(ids: string[]) {
    startUndo(async () => {
      show(ids.length === 1 ? await undoReview(ids[0]) : await undoPhotoReview(ids), false);
    });
  }

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed inset-x-0 ${raised ? "bottom-24" : "bottom-4"} z-50 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-lg px-4 py-2.5 text-sm text-white shadow-lg ${
            toast.tone === "ok" ? "bg-gray-900" : "bg-red-700"
          }`}
        >
          <span>{toast.message}</span>
          {toast.undoIds && (
            <button
              type="button"
              disabled={undoing}
              onClick={() => undo(toast.undoIds!)}
              className="rounded-md bg-white/15 px-2.5 py-1 font-semibold hover:bg-white/25 disabled:cursor-wait disabled:opacity-50"
            >
              {undoing ? "Undoing…" : "Undo"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="text-white/60 hover:text-white"
          >
            ×
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}

/** Up to this many marks, each one is a button; past it, a box to type in. */
const MOST_MARK_BUTTONS = 10;

/**
 * The comment box, the marks and one Marked button, shared by both forms.
 *
 * The marks alone say whether the answer was accepted: 0 is "Not accepted",
 * anything more is accepted. There used to be an Approve and a Reject beside
 * the marks, which could disagree with them - Approve on 0 told the student
 * "Approved!", and Reject on 2 threw the 2 away.
 */
function MarkFields({
  maxPoints,
  points: initial,
  comment,
}: {
  maxPoints: number;
  points: number;
  comment?: string | null;
}) {
  // null while the typed box is empty: there is nothing to save yet.
  const [points, setPoints] = useState<number | null>(initial);
  // Held here rather than by the box itself, which React empties when a save
  // fails: the comment would be lost with it.
  const [text, setText] = useState(comment ?? "");
  const t = markedText.en;
  const none = points === 0;
  return (
    <>
      <textarea
        name="comment"
        rows={2}
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Comment for the student (optional), e.g. Show the formula before substituting."
        aria-label="Comment for the student"
        className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
      />
      {/* A hidden field carries the marks, so the form being reset after a
          failed save cannot send a different number from the one shown. */}
      <input type="hidden" name="points" value={points ?? ""} />
      <MarksPicker maxPoints={maxPoints} points={points} onPick={setPoints} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <MarkedButton ready={points !== null} />
        {points !== null && (
          // The same words and colours as the student's Marked answers page.
          <p className="flex items-center gap-2 text-sm text-gray-600">
            Student sees
            <span
              className={`rounded-full px-3 py-1 text-sm font-bold ${
                none ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {none ? `${t.wrong} · ` : ""}
              {t.marks(points, maxPoints)}
            </span>
          </p>
        )}
      </div>
    </>
  );
}

/** The marks to tap, 0 up to all of them, or a box to type in for a long answer. */
function MarksPicker({
  maxPoints,
  points,
  onPick,
  label = "Marks",
  labelHidden = false,
}: {
  maxPoints: number;
  points: number | null;
  onPick: (points: number | null) => void;
  /** Read out in place of "Marks", where a page has several of these in a row. */
  label?: string;
  labelHidden?: boolean;
}) {
  if (maxPoints <= MOST_MARK_BUTTONS) {
    return (
      <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
        {!labelHidden && <span className="mr-1 text-sm font-medium text-gray-700">Marks</span>}
        {Array.from({ length: maxPoints + 1 }, (_, n) => (
          <button
            key={n}
            type="button"
            aria-pressed={points === n}
            aria-label={`${n} out of ${maxPoints}`}
            onClick={() => onPick(n)}
            className={`h-11 min-w-11 rounded-md border px-3 text-base font-semibold ${
              points === n
                ? "border-sky-700 bg-sky-700 text-white"
                : "border-gray-300 bg-white text-gray-700 hover:border-sky-400"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    );
  }
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
      {!labelHidden && "Marks"}
      <input
        type="number"
        aria-label={label}
        inputMode="numeric"
        min={0}
        max={maxPoints}
        value={points ?? ""}
        onChange={(e) => {
          const n = e.target.valueAsNumber;
          onPick(Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), maxPoints) : null);
        }}
        className="h-11 w-24 rounded-md border border-gray-300 px-2 text-base font-normal"
      />
      <span className="font-normal text-gray-500">out of {maxPoints}</span>
    </label>
  );
}

/** The one button: gives the answer, or the answers, the marks picked above it. */
function MarkedButton({ ready, width = "max-sm:w-full" }: { ready: boolean; width?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || !ready}
      className={`min-h-11 rounded-md bg-green-600 px-6 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50 ${width}`}
    >
      {pending ? "Saving…" : "Marked"}
    </button>
  );
}

/** Marks a pending answer, then offers to undo it for a few seconds. */
export function MarkForm({
  submissionId,
  maxPoints,
  points,
  comment,
}: {
  submissionId: string;
  maxPoints: number;
  /** What Claude would give, for an answer it left to the teacher. */
  points?: number;
  comment?: string;
}) {
  const show = useContext(ToastContext);
  return (
    <form
      action={async (formData) => show(await reviewSubmission(submissionId, formData), true)}
      className="flex flex-col gap-2"
    >
      <MarkFields maxPoints={maxPoints} points={points ?? maxPoints} comment={comment} />
    </form>
  );
}

/** One part of a question answered on paper, as the marking form needs it. */
export type PaperPart = {
  submissionId: string;
  label: string | null;
  question: string;
  maxPoints: number;
  scheme: string | null;
  /** Typed instead of written, or as well. */
  typed: string | null;
  /** Which of the photos it is on, when it is not on all of them. */
  onPhotos: string | null;
  /** What Claude left for the teacher. */
  note: string | null;
  /** Where the form starts: an undone mark, or Claude's suggestion. */
  points?: number;
  comment?: string;
};

/**
 * Every part of one question that a student answered on the same paper, beside
 * a single copy of the photo: tap each part's marks going down the page, then
 * one Marked for all of them.
 */
export function PaperForm({ parts }: { parts: PaperPart[] }) {
  const show = useContext(ToastContext);
  // Only what the teacher touched. A part they have not touched follows the
  // page, so a suggestion or a part that arrives meanwhile shows up.
  const [picked, setPicked] = useState<Record<string, number | null>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const t = markedText.en;

  const pointsOf = (p: PaperPart) =>
    p.submissionId in picked ? picked[p.submissionId] : (p.points ?? p.maxPoints);
  const commentOf = (p: PaperPart) => comments[p.submissionId] ?? p.comment ?? null;
  const got = parts.reduce((n, p) => n + (pointsOf(p) ?? 0), 0);
  const of = parts.reduce((n, p) => n + p.maxPoints, 0);

  return (
    <form
      action={async () =>
        show(
          await reviewPhotoAnswers(
            parts.map((p) => ({ submissionId: p.submissionId, points: pointsOf(p)!, comment: commentOf(p) ?? "" }))
          ),
          true
        )
      }
    >
      <ul className="divide-y divide-gray-200">
        {parts.map((p, i) => {
          const name = p.label ?? `Part ${i + 1}`;
          const comment = commentOf(p);
          return (
            <li key={p.submissionId} className="flex flex-col gap-2 py-4 first:pt-3">
              <p className="flex gap-3 text-sm">
                <span className="min-w-12 shrink-0 font-semibold text-sky-800">{name}</span>
                <span className="min-w-0 whitespace-pre-wrap text-gray-900">
                  {p.question}
                  {p.onPhotos && <span className="block text-xs text-gray-500">{p.onPhotos}</span>}
                </span>
              </p>
              {p.typed && <p className="whitespace-pre-wrap rounded-md bg-gray-50 p-3 text-sm">{p.typed}</p>}
              {p.scheme && (
                <p className="whitespace-pre-wrap rounded-md border border-sky-100 bg-sky-50 px-3 py-2 text-sm text-sky-900">
                  <span className="font-medium">Scheme:</span> {p.scheme}
                </p>
              )}
              {p.note && (
                <p className="rounded-md border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-950">
                  <span className="font-medium">Claude left this for you:</span> {p.note}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <MarksPicker
                  maxPoints={p.maxPoints}
                  points={pointsOf(p)}
                  onPick={(n) => setPicked((all) => ({ ...all, [p.submissionId]: n }))}
                  label={`Marks for ${name}`}
                  labelHidden
                />
                {comment === null && (
                  <button
                    type="button"
                    onClick={() => setComments((all) => ({ ...all, [p.submissionId]: "" }))}
                    aria-label={`Comment on ${name}`}
                    className="ml-auto min-h-11 px-2 text-sm font-medium text-sky-700 hover:underline"
                  >
                    + Comment
                  </button>
                )}
              </div>
              {comment !== null && (
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={comment}
                  autoFocus={comments[p.submissionId] === ""}
                  onChange={(e) => setComments((all) => ({ ...all, [p.submissionId]: e.target.value }))}
                  placeholder="Comment for the student (optional)"
                  aria-label={`Comment on ${name} for the student`}
                  className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                />
              )}
            </li>
          );
        })}
      </ul>
      {/* Always in reach: the parts of a long question run past the screen. */}
      <div
        className="sticky bottom-0 -mx-4 -mb-4 flex items-center justify-between gap-4 rounded-b-lg border-t border-gray-200 bg-white px-4 pt-3"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        <p aria-live="polite" className="text-sm font-semibold text-gray-900">
          {t.marks(got, of)}
        </p>
        <MarkedButton ready={parts.every((p) => pointsOf(p) !== null)} width="min-w-36" />
      </div>
    </form>
  );
}

/**
 * Changes a mark already given, starting from it. Also sends the answer back
 * to the pending pile, for when it is better marked again from scratch.
 */
export function RemarkForm({
  submissionId,
  maxPoints,
  points,
  comment,
}: {
  submissionId: string;
  maxPoints: number;
  points: number;
  comment: string | null;
}) {
  const show = useContext(ToastContext);
  const [undoing, startUndo] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  return (
    <div className="mt-2 flex flex-col gap-2">
      <form
        ref={form}
        action={async (formData) => show(await remarkSubmission(submissionId, formData), false)}
        className="flex flex-col gap-2"
      >
        <MarkFields maxPoints={maxPoints} points={points} comment={comment} />
      </form>
      <button
        type="button"
        disabled={undoing}
        onClick={() => {
          // With whatever is in the form, saved or not, so none of it is lost.
          const typed = form.current ? new FormData(form.current) : undefined;
          startUndo(async () => show(await undoReview(submissionId, typed), false));
        }}
        className="w-fit text-xs text-gray-500 underline hover:text-gray-800 disabled:cursor-wait disabled:opacity-50"
      >
        {undoing ? "Sending back…" : "Undo this mark (back to pending)"}
      </button>
    </div>
  );
}

const answers = (n: number) => `${n} answer${n === 1 ? "" : "s"}`;

/**
 * Has Claude mark the waiting answers it is sure of, a few at a time until
 * none are left, and leave the rest here for the teacher. Works while the
 * page is open; whatever was marked before it was closed stays marked.
 */
export function ClaudeMarkButton({ classKey, waiting }: { classKey: string | null; waiting: number }) {
  const [run, setRun] = useState<{ marked: number; left: number; cost: number; going: boolean; error?: string } | null>(null);
  const stop = useRef(false);

  async function start() {
    stop.current = false;
    const sum = { marked: 0, left: 0, cost: 0 };
    setRun({ ...sum, going: true });
    let error: string | undefined;
    for (;;) {
      let r;
      try {
        r = await markWithClaude(classKey);
      } catch {
        error = "The connection dropped. Press the button again to carry on.";
        break;
      }
      sum.marked += r.marked;
      sum.left += r.left;
      sum.cost += r.cost;
      error = r.error;
      // Nothing moved: another tab has the last few, or none are left.
      if (error || stop.current || r.remaining === 0 || r.marked + r.left === 0) break;
      setRun({ ...sum, going: true });
    }
    setRun({ ...sum, going: false, error });
  }

  const going = run?.going ?? false;
  if (waiting === 0 && !run) return null;
  return (
    <div className="mb-6 rounded-lg border border-violet-200 bg-violet-50 p-4">
      {(going || waiting > 0) && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={start}
            disabled={going}
            className="min-h-11 rounded-md bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {going ? "Claude is marking…" : `Ask Claude to mark ${answers(waiting)}`}
          </button>
          {going && (
            <button
              type="button"
              onClick={() => (stop.current = true)}
              className="min-h-11 rounded-md border border-violet-300 bg-white px-4 py-2 text-sm text-violet-900 hover:bg-violet-100"
            >
              Stop
            </button>
          )}
        </div>
      )}
      <p role="status" aria-live="polite" className="text-sm text-violet-950 not-first:mt-2">
        {!run
          ? "Each answer is checked twice. Students see their marks at once, and anything Claude is not sure of stays here for you."
          : `${going ? "Keep this page open. So far: " : ""}${answers(run.marked)} marked, ${run.left} left for you.${
              run.cost > 0 ? ` Used about US$${run.cost.toFixed(2)} of API credits.` : ""
            }`}
      </p>
      {run?.error && <p className="mt-1 text-sm font-medium text-red-700">{run.error}</p>}
    </div>
  );
}
