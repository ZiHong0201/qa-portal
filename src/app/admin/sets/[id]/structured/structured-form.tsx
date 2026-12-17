"use client";

import { useActionState, useRef, useState } from "react";
import type { FormState } from "@/lib/actions/auth";
import { DiagramField } from "../questions/question-form";
import { ANSWER_MODES, type AnswerMode } from "@/lib/answer-photos";

const MAX_PARTS = 12;

export type StructuredPart = {
  id?: string;
  label: string;
  body: string;
  points: number;
  explanation: string | null;
  answerMode: AnswerMode;
  /** Answers already given to this part; an answered part can't be removed. */
  submissionCount?: number;
};

type Row = StructuredPart & { key: number };

/** The label the next part most likely has: (a), (b), (c)... */
function nextLabel(rows: Row[]): string {
  const last = rows.at(-1)?.label.trim() ?? "";
  const m = /^\(([a-y])\)$/.exec(last);
  if (m) return `(${String.fromCharCode(m[1].charCodeAt(0) + 1)})`;
  return rows.length === 0 ? "(a)" : "";
}

export function StructuredForm({
  action,
  initial,
  submitLabel,
}: {
  action: (prevState: FormState, formData: FormData) => Promise<FormState>;
  initial?: { body: string; diagramUrl: string | null; parts: StructuredPart[] };
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  // Keys for parts added in this editor, well clear of the initial ones.
  const keyRef = useRef(MAX_PARTS);
  // Controlled, like the parts below, so an error from the server doesn't
  // clear what the teacher typed when React resets the form.
  const [intro, setIntro] = useState(initial?.body ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    (initial?.parts.length
      ? initial.parts
      : [
          { label: "(a)", body: "", points: 1, explanation: null, answerMode: "TEXT" as const },
          { label: "(b)", body: "", points: 1, explanation: null, answerMode: "TEXT" as const },
        ]
    ).map((p, i) => ({ ...p, key: i }))
  );

  const totalMarks = rows.reduce((sum, r) => sum + (Number(r.points) || 0), 0);

  function update(key: number, patch: Partial<StructuredPart>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function move(index: number, by: -1 | 1) {
    setRows((rs) => {
      const to = index + by;
      if (to < 0 || to >= rs.length) return rs;
      const copy = [...rs];
      [copy[index], copy[to]] = [copy[to], copy[index]];
      return copy;
    });
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="stemBody">
          Intro (optional)
        </label>
        <textarea
          id="stemBody"
          name="stemBody"
          rows={3}
          value={intro}
          onChange={(e) => setIntro(e.target.value)}
          placeholder="e.g. Diagram 1 shows a trolley moving down an inclined runway."
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
        <p className="mt-1 text-xs text-gray-500">
          Shown above every part, together with the diagram.
        </p>
      </div>

      <DiagramField initialUrl={initial?.diagramUrl ?? null} />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">
          Parts · {rows.length} part{rows.length === 1 ? "" : "s"} · {totalMarks} marks
        </legend>
        <p className="-mt-1 text-xs text-gray-500">
          Each part gets its own answer box and is marked on its own under Marking.
        </p>

        {rows.map((r, i) => {
          const answered = !!r.submissionCount;
          return (
            <div key={r.key} className="rounded-lg border border-gray-200 bg-gray-50/60 p-3">
              <input type="hidden" name="partId" value={r.id ?? ""} />
              <div className="mb-2 flex flex-wrap items-end gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Label</label>
                  <input
                    name="partLabel"
                    value={r.label}
                    onChange={(e) => update(r.key, { label: e.target.value })}
                    placeholder="(a)(i)"
                    maxLength={20}
                    className="w-24 rounded-md border border-gray-300 px-2 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Marks</label>
                  <input
                    name="partPoints"
                    type="number"
                    min={1}
                    max={1000}
                    required
                    value={r.points}
                    onChange={(e) => update(r.key, { points: Number(e.target.value) })}
                    className="w-20 rounded-md border border-gray-300 px-2 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Student answers by</label>
                  <select
                    name="partAnswerMode"
                    value={r.answerMode}
                    onChange={(e) => update(r.key, { answerMode: e.target.value as AnswerMode })}
                    className="rounded-md border border-gray-300 bg-white px-2 py-1.5"
                  >
                    {ANSWER_MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ml-auto flex items-center gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label="Move part up"
                    className="rounded border border-gray-300 px-2 py-0.5 hover:bg-white disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={i === rows.length - 1}
                    aria-label="Move part down"
                    className="rounded border border-gray-300 px-2 py-0.5 hover:bg-white disabled:opacity-30"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                    disabled={rows.length === 1 || answered}
                    title={answered ? "Students have answered this part, so it can't be removed" : undefined}
                    className="text-red-600 hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline"
                  >
                    Remove
                  </button>
                </div>
              </div>

              <label className="mb-1 block text-xs font-medium text-gray-600">Question</label>
              <textarea
                name="partBody"
                required
                rows={2}
                value={r.body}
                onChange={(e) => update(r.key, { body: e.target.value })}
                placeholder="e.g. Name the physical quantity represented by the gradient of the graph."
                className="mb-2 w-full rounded-md border border-gray-300 bg-white px-3 py-2"
              />

              <label className="mb-1 block text-xs font-medium text-gray-600">
                Marking scheme / model answer (optional)
              </label>
              <textarea
                name="partScheme"
                rows={2}
                value={r.explanation ?? ""}
                onChange={(e) => update(r.key, { explanation: e.target.value })}
                placeholder="Shown to the teacher when marking, and to the student once marked."
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2"
              />
              {answered && (
                <p className="mt-1 text-xs text-amber-700">
                  {r.submissionCount} student{r.submissionCount === 1 ? " has" : "s have"} answered
                  this part. Their marks won&apos;t change.
                </p>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() =>
            setRows((rs) => [
              ...rs,
              {
                key: keyRef.current++,
                label: nextLabel(rs),
                body: "",
                points: 1,
                explanation: null,
                // A Maths question usually wants every part's working, so a
                // new part starts the way the one above it answers.
                answerMode: rs.at(-1)?.answerMode ?? "TEXT",
              },
            ])
          }
          disabled={rows.length >= MAX_PARTS}
          className="self-start rounded-md border border-dashed border-gray-400 px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-40"
        >
          + Add part
        </button>
      </fieldset>

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}
