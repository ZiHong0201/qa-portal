"use client";

import { Fragment, useEffect, useState } from "react";
import { ChoiceText, QuestionText } from "@/components/question-text";
import type { SetPreviewData } from "./[id]/preview/route";

type Question = SetPreviewData["questions"][number];

const ANSWER_MODE = {
  TEXT: "Typed answer",
  PHOTO: "Photo of working",
  BOTH: "Typed answer and photo of working",
} as const;

function Diagram({ src }: { src: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      className="my-2 max-h-56 w-auto max-w-full rounded-md border border-gray-200 bg-white object-contain"
    />
  );
}

function QuestionRow({ question: q, number }: { question: Question; number: number }) {
  return (
    <li className={`flex gap-3 border-b border-gray-100 px-5 py-4 ${q.isActive ? "" : "opacity-60"}`}>
      <span className="w-6 shrink-0 text-sm font-semibold text-gray-500">{number}</span>
      <div className="min-w-0 flex-1">
        <p className="mb-0.5 text-xs text-gray-500">
          {q.stemId && `Part ${q.partLabel || "—"} · `}
          {q.points} mark{q.points === 1 ? "" : "s"}
          {q.type === "FREE_RESPONSE" && ` · ${ANSWER_MODE[q.answerMode]}`}
          {!q.isActive && " · Inactive: students don't see it"}
        </p>
        {q.diagramUrl && <Diagram src={q.diagramUrl} />}
        <QuestionText text={q.body} className="text-sm font-medium text-gray-900" tableClassName="text-sm" />
        {q.type !== "FREE_RESPONSE" && (
          <ul className="mt-2 grid gap-x-4 gap-y-1 text-sm @lg:grid-cols-2">
            {q.choices.map((choice, i) => (
              <li
                key={choice.id}
                className={`flex min-w-0 gap-2 ${choice.isCorrect ? "font-semibold text-green-700" : "text-gray-600"}`}
              >
                <span className="shrink-0">{String.fromCharCode(65 + i)}</span>
                <span className="min-w-0 break-words">
                  <ChoiceText text={choice.text} />
                  {choice.isCorrect && (
                    <>
                      <span aria-hidden="true"> ✓</span>
                      <span className="sr-only"> (correct answer)</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {q.explanation && (
          <div className="mt-2 text-sm text-gray-600">
            <span className="font-medium text-gray-700">
              {q.type === "FREE_RESPONSE" ? "Marking scheme" : "Explanation"}
            </span>
            <QuestionText text={q.explanation} tableClassName="text-sm" />
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * One set's questions as a teacher reads them before releasing it. Give it a
 * `key` of the set's id: each set starts from its own loading state.
 */
export function SetQuestions({ setId }: { setId: string }) {
  const [data, setData] = useState<SetPreviewData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    fetch(`/admin/sets/${setId}/preview`, { signal: abort.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        setData((await res.json()) as SetPreviewData);
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => abort.abort();
  }, [setId, attempt]);

  if (failed) {
    return (
      <div className="px-5 py-6 text-sm text-gray-600">
        <p className="mb-3">The questions could not be loaded.</p>
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
          className="rounded-md border border-gray-300 px-3 py-1.5 font-medium hover:bg-gray-50"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="px-5 py-6" role="status">
        <span className="sr-only">Loading the questions…</span>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} aria-hidden="true" className="mb-6 animate-pulse">
            <div className="mb-2 h-4 w-4/5 rounded bg-gray-200" />
            <div className="h-3 w-3/5 rounded bg-gray-100" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <>
      {data.description && (
        <p className="border-b border-gray-100 px-5 py-3 text-sm whitespace-pre-wrap text-gray-600">{data.description}</p>
      )}
      {data.questions.length === 0 && <p className="px-5 py-6 text-sm text-gray-500">No questions in this set yet.</p>}
      <ol>
        {data.questions.map((q, i) => (
          <Fragment key={q.id}>
            {/* The shared top of a structured question, above its first part. */}
            {q.stem && q.stemId !== data.questions[i - 1]?.stemId && (
              <li className="border-b border-sky-100 bg-sky-50 px-5 py-3">
                <p className="text-xs font-medium text-sky-700">Structured question</p>
                {q.stem.diagramUrl && <Diagram src={q.stem.diagramUrl} />}
                {q.stem.body && (
                  <QuestionText text={q.stem.body} className="text-sm font-medium text-gray-900" tableClassName="text-sm" />
                )}
              </li>
            )}
            <QuestionRow question={q} number={i + 1} />
          </Fragment>
        ))}
      </ol>
    </>
  );
}
