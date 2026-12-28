"use client";

import { useEffect, useRef } from "react";
import { paperLabel, parseExamPaper } from "@/lib/exam-paper";
import { nameInChapter } from "@/lib/set-title";
import type { BrowsableSet } from "./set-folders";

export const activeQuestions = (set: BrowsableSet) => set.questions.filter((q) => q.isActive).length;

/** "Form 4 and Form 5", or "" for sets given to no form. */
export function formsOf(sets: BrowsableSet[]): string {
  const forms = [...new Set(sets.flatMap((s) => s.grades.map((g) => g.grade)))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );
  return forms.length > 1 ? `${forms.slice(0, -1).join(", ")} and ${forms.at(-1)}` : (forms[0] ?? "");
}

/** The last look before several papers go out together: which, and to whom. */
export function ReleaseDialog({
  sets,
  subject,
  chapterLabel,
  pending,
  onCancel,
  onConfirm,
}: {
  sets: BrowsableSet[];
  subject: string;
  chapterLabel: (set: BrowsableSet) => string;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  const papers = `${sets.length} paper${sets.length === 1 ? "" : "s"}`;
  const forms = formsOf(sets);
  const noForm = sets.filter((s) => s.grades.length === 0).length;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="release-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) onCancel();
      }}
      className="m-auto w-[32rem] max-w-[calc(100vw-2rem)] rounded-2xl bg-white p-6 text-gray-900 shadow-xl backdrop:bg-black/45"
    >
      <h2 id="release-title" className="text-xl font-bold">
        Release {sets.length === 1 ? "this paper" : `these ${papers}`}?
      </h2>
      <ul className="mt-4 max-h-[40dvh] divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200">
        {sets.map((set) => (
          <li key={set.id} className="px-4 py-2.5">
            <p className="text-sm font-semibold">{nameInChapter(set.title)}</p>
            <p className="text-xs text-gray-500">
              {[
                chapterLabel(set),
                parseExamPaper(set.paper) && paperLabel(parseExamPaper(set.paper)!),
                formsOf([set]) || "No form",
                `${set._count.questions} questions`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {activeQuestions(set) === 0 && (
              <p className="text-xs font-medium text-amber-700">No active questions yet, so students will find it empty.</p>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <p className="font-semibold">Who sees them, straight away</p>
        {forms && (
          <p>
            Every {forms} student who takes {subject}, at all centres.
          </p>
        )}
        {noForm > 0 && (
          <p>
            {noForm === sets.length ? "No student: " : `${noForm} of them reach no student: `}no form is set. Add one under
            Edit.
          </p>
        )}
        {forms && sets.length > 1 && <p>Students get one phone notice, not {sets.length}.</p>}
      </div>
      <div className="mt-5 flex justify-end gap-3">
        <button
          type="button"
          autoFocus
          disabled={pending}
          onClick={onCancel}
          className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={onConfirm}
          className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:cursor-wait disabled:opacity-50"
        >
          {pending ? "Releasing…" : `Release ${papers}`}
        </button>
      </div>
    </dialog>
  );
}
