"use client";

import { useState, type ReactNode } from "react";

export type PlayableSet = {
  id: string;
  title: string;
  subject: string;
  grades: string[];
  count: number;
};

const NO_GRADE = "No grade";

const byNumber = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

function inGrade(set: PlayableSet, grade: string) {
  return grade === NO_GRADE ? set.grades.length === 0 : set.grades.includes(grade);
}

function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-10 rounded-full border px-4 py-1.5 text-sm font-medium ${
        selected
          ? "border-sky-600 bg-sky-600 text-white"
          : "border-gray-300 bg-white text-gray-700 hover:border-sky-300 hover:bg-sky-50"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Form first, then subject, then the paper: one long dropdown of every set
 * was too hard to search, especially on a phone. A set shared by several
 * forms shows under each of them, as in the admin sets browser.
 */
export function SetPicker({
  sets,
  gradeOrder,
  value,
  onChange,
}: {
  sets: PlayableSet[];
  /** Grade names in master-data order, for ordering the form chips. */
  gradeOrder: string[];
  value: string;
  onChange: (setId: string) => void;
}) {
  const used = new Set(sets.flatMap((s) => (s.grades.length ? s.grades : [NO_GRADE])));
  const grades = [
    ...gradeOrder.filter((g) => used.has(g)),
    // A grade since removed from master data still has sets tagged with it.
    ...[...used].filter((g) => g !== NO_GRADE && !gradeOrder.includes(g)).sort(byNumber),
    ...(used.has(NO_GRADE) ? [NO_GRADE] : []),
  ];

  const [grade, setGrade] = useState<string | null>(grades.length === 1 ? grades[0] : null);
  const [subject, setSubject] = useState<string | null>(null);

  const setsInGrade = grade === null ? [] : sets.filter((s) => inGrade(s, grade));
  const subjects = [...new Set(setsInGrade.map((s) => s.subject))].sort(byNumber);
  // With one subject in the form there is nothing to choose between.
  const activeSubject = subjects.length > 1 ? subject : null;
  const shown = setsInGrade.filter((s) => activeSubject === null || s.subject === activeSubject);
  const shownSubjects = subjects.filter((subj) => shown.some((s) => s.subject === subj));

  function chooseGrade(g: string) {
    setGrade(g);
    setSubject(null);
    const current = sets.find((s) => s.id === value);
    if (current && !inGrade(current, g)) onChange("");
  }

  function chooseSubject(subj: string | null) {
    setSubject(subj);
    const current = sets.find((s) => s.id === value);
    if (current && subj !== null && current.subject !== subj) onChange("");
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Form</legend>
        <div className="flex flex-wrap gap-2">
          {grades.map((g) => (
            <Chip key={g} selected={grade === g} onClick={() => chooseGrade(g)}>
              {g}
            </Chip>
          ))}
        </div>
      </fieldset>

      {subjects.length > 1 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Subject</legend>
          <div className="flex flex-wrap gap-2">
            <Chip selected={activeSubject === null} onClick={() => chooseSubject(null)}>
              All
            </Chip>
            {subjects.map((subj) => (
              <Chip key={subj} selected={activeSubject === subj} onClick={() => chooseSubject(subj)}>
                {subj}
              </Chip>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Paper</legend>
        {grade === null ? (
          <p className="text-sm text-gray-500">Choose a form to see its papers.</p>
        ) : (
          shownSubjects.map((subj) => (
            <div key={subj} className="flex flex-col gap-2">
              {shownSubjects.length > 1 && (
                <p className="mt-1 text-xs font-semibold tracking-wide text-gray-500 uppercase">
                  {subj}
                </p>
              )}
              {shown
                .filter((s) => s.subject === subj)
                .sort((a, b) => byNumber(a.title, b.title))
                .map((s) => (
                  <label
                    key={s.id}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm ${
                      s.id === value
                        ? "border-sky-500 bg-sky-50 ring-1 ring-sky-500"
                        : "border-gray-200 bg-white hover:border-sky-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="questionSetId"
                      value={s.id}
                      checked={s.id === value}
                      onChange={() => onChange(s.id)}
                      className="size-4 shrink-0 accent-sky-600"
                    />
                    <span className="min-w-0 flex-1">{s.title}</span>
                    <span className="shrink-0 text-xs text-gray-500">
                      {s.count} question{s.count === 1 ? "" : "s"}
                    </span>
                  </label>
                ))}
            </div>
          ))
        )}
      </fieldset>
    </div>
  );
}
