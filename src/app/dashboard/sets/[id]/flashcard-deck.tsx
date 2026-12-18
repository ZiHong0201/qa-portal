"use client";

import { useEffect, useState } from "react";
import { AnswerForm } from "./answer-form";
import { CelebratingPet, PetFace } from "@/components/pet-decor";
import { SetCompleteCelebration } from "@/components/set-complete-celebration";
import { useQuestionHint } from "@/components/question-hint-context";
import type { SubmitAnswerState } from "@/lib/actions/submissions";
import { setQuestionLanguage } from "@/lib/actions/language";
import { pickBody, pickChoice, type QuestionLanguage } from "@/lib/bilingual";
import { useUiLang } from "@/components/ui-language";
import { setsText } from "@/lib/text/sets";
import { AiNotice } from "@/lib/ai-notice";
import { blockingHandlers } from "@/lib/integrity";
import { ChoiceText, QuestionText } from "@/components/question-text";
import { BetaBadge } from "@/components/beta-badge";
import type { AnswerMode } from "@/lib/answer-photos";

export type FlashcardChoice = { id: string; text: string };

export type FlashcardQuestion = {
  id: string;
  body: string;
  type: "MULTIPLE_CHOICE" | "FREE_RESPONSE";
  /** For a written question: typed, a photo of the working, or both. */
  answerMode?: AnswerMode;
  diagramUrl: string | null;
  /** The shared intro and diagram, when this card is a part of a structured question. */
  stem?: { body: string; diagramUrl: string | null } | null;
  /** How the paper numbers this part, e.g. "(a)(i)". */
  partLabel?: string | null;
  points: number;
  choices: FlashcardChoice[];
  submission: {
    status: string;
    pointsAwarded: number;
    secondsTaken?: number | null;
    /** Photos of the working sent with the answer (deleted a month after marking). */
    photos?: string[];
    /** The teacher's note from marking, if they left one. */
    teacherComment?: string | null;
  } | null;
  correctAnswerText: string | null;
  explanation: string | null;
  hints: string[];
};

/**
 * Shown only once every question is answered. Students see how long they took
 * per question afterwards, as something to reflect on - never while they are
 * still working, where a visible clock would just add pressure.
 *
 * Questions answered before timing was recorded have no value, so they are
 * left out of the average rather than counted as zero.
 */
function TimingSummary({ cards }: { cards: FlashcardQuestion[] }) {
  const t = setsText[useUiLang()];
  const timed = cards
    .map((c, i) => ({ n: i + 1, seconds: c.submission?.secondsTaken ?? null, card: c }))
    .filter((t): t is { n: number; seconds: number; card: FlashcardQuestion } => t.seconds !== null);

  if (timed.length === 0) return null;

  const total = timed.reduce((sum, t) => sum + t.seconds, 0);
  const average = Math.round(total / timed.length);
  const slowest = timed.reduce((a, b) => (b.seconds > a.seconds ? b : a));

  return (
    <details className="mb-6 rounded-xl border border-sky-100 bg-white p-4">
      <summary className="cursor-pointer text-sm font-medium text-sky-900">
        {t.timingSummary(t.humanTime(total), t.humanTime(average))}
      </summary>

      <p className="mt-2 text-xs text-gray-500">
        {t.slowest(slowest.n, t.humanTime(slowest.seconds))}
      </p>

      <ul className="mt-3 flex flex-col gap-1">
        {timed.map((row) => {
          const status = row.card.submission!.status;
          return (
            <li key={row.card.id} className="flex items-center gap-2 text-xs">
              <span className="w-8 shrink-0 text-gray-400">{t.questionShort(row.n)}</span>
              <span
                className={`h-1.5 rounded-full ${BAR_COLOR(status)}`}
                // Relative to the slowest answer, so the shape of the set is
                // visible at a glance without reading every number.
                style={{ width: `${Math.max(4, (row.seconds / slowest.seconds) * 60)}%` }}
              />
              <span className="shrink-0 text-gray-500">{t.humanTime(row.seconds)}</span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function isCorrect(status: string) {
  return status === "CORRECT" || status === "APPROVED";
}

/**
 * The bar colour for one answer in the end-of-set summary.
 *
 * A written answer sits at PENDING until a teacher marks it, and that is not
 * the same as getting it wrong - showing it red would tell a student they had
 * failed a question nobody has looked at yet.
 */
function BAR_COLOR(status: string) {
  if (isCorrect(status)) return "bg-emerald-400";
  if (status === "PENDING") return "bg-blue-300";
  return "bg-rose-300";
}

const STATUS_TEXT_COLOR: Record<string, string> = {
  PENDING: "text-blue-700",
  CORRECT: "text-emerald-700",
  APPROVED: "text-emerald-700",
  INCORRECT: "text-rose-700",
  REJECTED: "text-rose-700",
};

/**
 * BM / English / Both, for a set written in both. Switching is instant - the
 * card is re-read from the bilingual text already on the page - and the
 * choice is saved to the account in the background for next time.
 */
function LanguageSwitch({
  value,
  onChange,
}: {
  value: QuestionLanguage;
  onChange: (lang: QuestionLanguage) => void;
}) {
  const t = setsText[useUiLang()];
  return (
    <div role="group" aria-label={t.questionLanguage} className="inline-flex rounded-full bg-sky-50 p-0.5 text-xs">
      {(["ms", "en", "both"] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={value === lang}
          onClick={() => onChange(lang)}
          className={`rounded-full px-2.5 py-0.5 font-semibold ${
            value === lang ? "bg-sky-600 text-white" : "text-sky-700 hover:bg-sky-100"
          }`}
        >
          {t.questionLanguageLabels[lang]}
        </button>
      ))}
    </div>
  );
}

export function FlashcardDeck({
  questions,
  studentId,
  bilingual = false,
  initialLanguage = "both",
}: {
  questions: FlashcardQuestion[];
  /** Whose photos these are: a photo upload goes under the student's own folder. */
  studentId?: string;
  bilingual?: boolean;
  initialLanguage?: QuestionLanguage;
}) {
  const t = setsText[useUiLang()];
  const [cards, setCards] = useState(questions);
  const [language, setLanguage] = useState<QuestionLanguage>(bilingual ? initialLanguage : "both");
  const chooseLanguage = (lang: QuestionLanguage) => {
    setLanguage(lang);
    void setQuestionLanguage(lang);
  };
  const [index, setIndex] = useState(() => {
    const firstUnanswered = questions.findIndex((q) => !q.submission);
    return firstUnanswered === -1 ? 0 : firstUnanswered;
  });
  const [justCompleted, setJustCompleted] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // The id of the card that was just answered correctly, and so should slide
  // on by itself. Holding the id rather than a boolean means revisiting an
  // answered card with Previous never re-triggers the advance - the student
  // can go back and reread the explanation for as long as they like.
  const [autoAdvanceId, setAutoAdvanceId] = useState<string | null>(null);
  // True while an answer is being submitted; navigation is held until it
  // lands, so the result can never be stranded on the server (see AnswerForm).
  const [submitting, setSubmitting] = useState(false);

  const total = cards.length;
  const safeIndex = Math.min(index, total - 1);
  const q = cards[safeIndex];
  const submission = q.submission;
  // The card as read in the chosen language. Ids are untouched, so answering
  // in English submits exactly what answering in BM would.
  const view = {
    body: pickBody(q.body, language),
    stemBody: q.stem?.body ? pickBody(q.stem.body, language) : "",
    choices: q.choices.map((c) => ({ ...c, text: pickChoice(c.text, language) })),
    correctAnswerText: q.correctAnswerText && pickChoice(q.correctAnswerText, language),
    explanation: q.explanation && pickBody(q.explanation, language),
  };

  const { setHint } = useQuestionHint();
  useEffect(() => {
    setHint(q.hints.length > 0 ? { questionId: q.id, hints: q.hints } : null);
    return () => setHint(null);
  }, [q.id, q.hints, setHint]);

  // Only a card just answered correctly advances on its own. A wrong answer
  // stays put so the student can read why, and moves on when they press Next.
  useEffect(() => {
    if (autoAdvanceId !== q.id || safeIndex >= total - 1) return;
    const advanceDelay = 1400;
    const fadeDuration = 220;
    const startFade = setTimeout(() => setLeaving(true), advanceDelay);
    const advance = setTimeout(() => {
      setIndex((i) => Math.min(total - 1, i + 1));
      setLeaving(false);
      setAutoAdvanceId(null);
    }, advanceDelay + fadeDuration);
    return () => {
      clearTimeout(startFade);
      clearTimeout(advance);
    };
  }, [autoAdvanceId, q.id, safeIndex, total]);

  // Hold the overlay back for a beat so the student reads the result of the
  // answer that finished the set before the curtain comes down on it.
  useEffect(() => {
    if (!justCompleted) return;
    const t = setTimeout(() => setShowCelebration(true), 900);
    return () => clearTimeout(t);
  }, [justCompleted]);

  const progressPct = total > 0 ? ((safeIndex + 1) / total) * 100 : 0;

  const answered = cards.filter((c) => c.submission).length;
  const totalMarks = cards.reduce((sum, c) => sum + c.points, 0);
  const marksObtained = cards.reduce((sum, c) => sum + (c.submission?.pointsAwarded ?? 0), 0);
  const complete = total > 0 && answered === total;

  function handleSubmitted(questionId: string, result: NonNullable<SubmitAnswerState["result"]>) {
    const next = cards.map((c) =>
      c.id === questionId
        ? {
            ...c,
            submission: {
              status: result.status,
              pointsAwarded: result.pointsAwarded,
              photos: result.photoUrls,
            },
            correctAnswerText: result.correctAnswerText,
            explanation: result.explanation,
          }
        : c
    );
    setCards(next);

    // Correct answers carry straight on; a wrong one waits for the student.
    if (isCorrect(result.status)) setAutoAdvanceId(questionId);

    const wasComplete = cards.every((c) => c.submission);
    const nowComplete = next.every((c) => c.submission);
    if (!wasComplete && nowComplete && next.length > 0) {
      setJustCompleted(true);
    }
  }

  return (
    <div>
      {showCelebration && (
        <SetCompleteCelebration
          marksObtained={marksObtained}
          totalMarks={totalMarks}
          onClose={() => setShowCelebration(false)}
        />
      )}

      {complete ? (
        <>
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            {justCompleted && <CelebratingPet className="shrink-0" />}
            <p className="font-medium text-emerald-800">
              {t.setCompleted(marksObtained, totalMarks)}
            </p>
          </div>
          <TimingSummary cards={cards} />
        </>
      ) : (
        <p className="mb-6 inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-800">
          {t.answeredOf(answered, total)}
        </p>
      )}

      <div
        key={q.id}
        className={`rounded-xl border border-sky-100 bg-white p-4 shadow-sm transition-opacity duration-200 ease-in ${
          leaving ? "opacity-0" : "animate-card-enter opacity-100"
        }`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
            {t.cardOf(safeIndex + 1, total, q.points)}
          </span>
          {q.stem && <BetaBadge title={t.betaHint} className="mr-auto" />}
          {bilingual && <LanguageSwitch value={language} onChange={chooseLanguage} />}
        </div>

        {q.stem && (
          // The shared top of a structured question, repeated on each of its
          // parts so the diagram is always in view while answering.
          <div className="mb-3 border-b border-dashed border-sky-200 pb-3">
            {view.stemBody && (
              <QuestionText
                text={view.stemBody}
                className="mb-3 select-none text-gray-800"
                {...blockingHandlers()}
              />
            )}
            {q.stem.diagramUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                {...blockingHandlers()}
                src={q.stem.diagramUrl}
                alt={t.diagramAlt}
                className="max-w-full rounded-md border border-sky-200"
              />
            )}
          </div>
        )}

        {/* The question can't be selected or copied, so it can't be pasted
            into a chatbot either - the hidden note would show in the paste
            box and simply be deleted. A screenshot still gets round this;
            it's a speed bump, like the blocking on the answer form. */}
        {q.partLabel && (
          <p className="mb-1 text-sm font-bold text-sky-800">{q.partLabel}</p>
        )}
        <QuestionText
          text={view.body}
          className="mb-3 select-none font-medium text-gray-900"
          {...blockingHandlers()}
        >
          {/* Still here for AI agents, which read the page rather than the clipboard. */}
          <AiNotice />
        </QuestionText>
        {q.diagramUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            {...blockingHandlers()}
            src={q.diagramUrl}
            alt={t.diagramAlt}
            className="mb-3 max-w-full rounded-md border border-sky-200"
          />
        )}

        {submission?.photos && submission.photos.length > 0 && (
          <div className="mb-3">
            <p className="mb-1 text-xs font-semibold text-sky-800">{t.yourWorking}</p>
            <div className="flex flex-wrap gap-2">
              {submission.photos.map((url, i) => (
                <a key={url} href={url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={t.photoAlt(i + 1)}
                    className="h-28 w-auto rounded-md border border-sky-200 object-cover"
                  />
                </a>
              ))}
            </div>
          </div>
        )}
        {submission &&
          q.answerMode &&
          q.answerMode !== "TEXT" &&
          submission.status !== "PENDING" &&
          !submission.photos?.length && (
            <p className="mb-3 text-xs text-gray-500">{t.photosRemoved}</p>
          )}

        {submission ? (
          <div className="rounded-lg border border-sky-100 bg-sky-50/60 px-3 py-2">
            <div className="flex items-center gap-2">
              {(submission.status === "CORRECT" || submission.status === "APPROVED") && (
                <PetFace key={q.id} className="animate-pet-pop h-7 w-7 shrink-0" />
              )}
              <p className={`text-sm font-medium ${STATUS_TEXT_COLOR[submission.status]}`}>
                {t.resultMessages[submission.status as keyof typeof t.resultMessages](
                  submission.pointsAwarded
                )}
              </p>
            </div>
            {submission.teacherComment && (
              <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                <p className="mb-0.5 text-xs font-semibold text-amber-800">{t.teacherComment}</p>
                <p className="whitespace-pre-wrap">{submission.teacherComment}</p>
              </div>
            )}
            {submission.status !== "PENDING" && (
              <div className="mt-2 border-t border-sky-200 pt-2 text-sm text-sky-900/80">
                <div>
                  <span className="font-medium text-sky-950">{t.correctAnswer}</span>{" "}
                  {view.correctAnswerText ? <ChoiceText text={view.correctAnswerText} /> : "—"}
                </div>
                {view.explanation && <QuestionText text={view.explanation} className="mt-1" />}
                {!isCorrect(submission.status) && safeIndex < total - 1 && (
                  <p className="mt-2 text-xs font-medium text-sky-600">
                    {t.takeYourTime}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <AnswerForm
            questionId={q.id}
            type={q.type}
            answerMode={q.answerMode ?? "TEXT"}
            studentId={studentId}
            choices={view.choices}
            onSubmitted={(result) => handleSubmitted(q.id, result)}
            onPendingChange={setSubmitting}
          />
        )}
      </div>

      <div className="relative mt-8 mb-2">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-sky-100">
          <div
            className="h-full rounded-full bg-sky-500 transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div
          className="absolute -top-3.5 -translate-x-1/2 transition-all duration-500 ease-out"
          style={{ left: `${progressPct}%` }}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md ring-2 ring-sky-300">
            <PetFace className="h-6 w-6 animate-bounce" />
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setLeaving(false);
            // Cancels any advance still pending on the card being left, so
            // stepping back doesn't get yanked forward a moment later.
            setAutoAdvanceId(null);
            setIndex((i) => Math.max(0, i - 1));
          }}
          disabled={safeIndex === 0 || submitting}
          className="rounded-lg border border-sky-200 px-4 py-2 font-medium text-sky-700 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          &larr; {t.previous}
        </button>
        <button
          type="button"
          onClick={() => {
            setLeaving(false);
            setAutoAdvanceId(null);
            setIndex((i) => Math.min(total - 1, i + 1));
          }}
          disabled={safeIndex === total - 1 || !submission || submitting}
          title={!submission ? t.answerFirst : undefined}
          className="rounded-lg border border-sky-200 px-4 py-2 font-medium text-sky-700 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t.next} &rarr;
        </button>
      </div>
    </div>
  );
}
