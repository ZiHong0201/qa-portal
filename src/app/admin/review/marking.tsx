"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import {
  remarkSubmission,
  reviewSubmission,
  undoReview,
  type MarkResult,
} from "@/lib/actions/submissions";
import { SubmitButton } from "@/components/submit-button";

/** How long the Undo stays offered after a mark. */
const UNDO_SECONDS = 10;

type Toast = { key: number; message: string; tone: "ok" | "error"; undoId?: string };

const ToastContext = createContext<(result: MarkResult, offerUndo: boolean) => void>(() => {});

/**
 * Holds the note shown after each mark, with its Undo. It sits above the list
 * rather than in a row because a marked answer's row leaves the list the
 * moment the page refreshes, and the note has to outlive it.
 */
export function MarkingToasts({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [undoing, startUndo] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextKey = useRef(0);

  const show = useCallback((result: MarkResult, offerUndo: boolean) => {
    nextKey.current += 1;
    setToast(
      result.ok
        ? {
            key: nextKey.current,
            message: result.message,
            tone: "ok",
            undoId: offerUndo ? result.submissionId : undefined,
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

  function undo(id: string) {
    startUndo(async () => {
      show(await undoReview(id), false);
    });
  }

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed inset-x-0 bottom-4 z-50 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-lg px-4 py-2.5 text-sm text-white shadow-lg ${
            toast.tone === "ok" ? "bg-gray-900" : "bg-red-700"
          }`}
        >
          <span>{toast.message}</span>
          {toast.undoId && (
            <button
              type="button"
              disabled={undoing}
              onClick={() => undo(toast.undoId!)}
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

/** The comment box, marks and verdict buttons, shared by both forms. */
function MarkFields({
  maxPoints,
  points,
  comment,
}: {
  maxPoints: number;
  points: number;
  comment?: string | null;
}) {
  return (
    <>
      <textarea
        name="comment"
        rows={2}
        maxLength={1000}
        defaultValue={comment ?? ""}
        placeholder="Comment for the student (optional), e.g. Show the formula before substituting."
        aria-label="Comment for the student"
        className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
      />
      <div className="flex items-center gap-3">
        <input
          type="number"
          name="points"
          min={0}
          max={maxPoints}
          defaultValue={points}
          aria-label="Marks"
          className="w-20 rounded-md border border-gray-300 px-2 py-1"
        />
        <SubmitButton
          name="decision"
          value="APPROVED"
          pendingText="..."
          className="rounded-md bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700"
        >
          Approve
        </SubmitButton>
        <SubmitButton
          name="decision"
          value="REJECTED"
          pendingText="..."
          className="rounded-md bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700"
        >
          Reject
        </SubmitButton>
      </div>
    </>
  );
}

/** Marks a pending answer, then offers to undo it for a few seconds. */
export function MarkForm({ submissionId, maxPoints }: { submissionId: string; maxPoints: number }) {
  const show = useContext(ToastContext);
  return (
    <form
      action={async (formData) => show(await reviewSubmission(submissionId, formData), true)}
      className="flex flex-col gap-2"
    >
      <MarkFields maxPoints={maxPoints} points={maxPoints} />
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
  return (
    <div className="mt-2 flex flex-col gap-2">
      <form
        action={async (formData) => show(await remarkSubmission(submissionId, formData), false)}
        className="flex flex-col gap-2"
      >
        <MarkFields maxPoints={maxPoints} points={points} comment={comment} />
      </form>
      <button
        type="button"
        disabled={undoing}
        onClick={() => startUndo(async () => show(await undoReview(submissionId), false))}
        className="w-fit text-xs text-gray-500 underline hover:text-gray-800 disabled:cursor-wait disabled:opacity-50"
      >
        {undoing ? "Sending back…" : "Undo this mark (back to pending)"}
      </button>
    </div>
  );
}
