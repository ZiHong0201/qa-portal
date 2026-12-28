"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnswerForm } from "./answer-form";
import { QuestionPicture } from "./question-picture";
import { TickIcon } from "./send-check";
import { WrittenQuestion } from "./written-question";
import { CelebratingPet, PetFace } from "@/components/pet-decor";
import { SetCompleteCelebration } from "@/components/set-complete-celebration";
import { useQuestionHint } from "@/components/question-hint-context";
import type { SentAnswer, SubmitAnswerState } from "@/lib/actions/submissions";
import { setQuestionLanguage } from "@/lib/actions/language";
import { pickBody, pickChoice, type QuestionLanguage } from "@/lib/bilingual";
import { useUiLang } from "@/components/ui-language";
import { setsText } from "@/lib/text/sets";
import { AiNotice } from "@/lib/ai-notice";
import { blockingHandlers } from "@/lib/integrity";
import { ChoiceText, QuestionText } from "@/components/question-text";
import type { AnswerMode } from "@/lib/answer-photos";

export type FlashcardChoice = { id: string; text: string };

export type FlashcardQuestion = {
  id: string;
  body: string;
  type: "MULTIPLE_CHOICE" | "FREE_RESPONSE";
  /** For a written question: typed or on paper, a photo of the working, or both. */
  answerMode?: AnswerMode;
  diagramUrl: string | null;
  /** The shared intro and diagram, when this card is a part of a structured question. */
  stem?: { id: string; body: string; diagramUrl: string | null } | null;
  /** How the paper numbers this part, e.g. "(a)(i)". */
  partLabel?: string | null;
  points: number;
  choices: FlashcardChoice[];
  submission: {
    status: string;
    pointsAwarded: number;
    secondsTaken?: number | null;
    /** What was typed, for a written answer. */
    answerText?: string | null;
    /** Photos of the paper sent with the answer (deleted a month after marking). */
    photos?: string[];
    /** The teacher's note from marking, if they left one. */
    teacherComment?: string | null;
    /** The mark is Claude's, not yet changed by a teacher. */
    byAi?: boolean;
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
function TimingSummary({ steps }: { steps: FlashcardQuestion[][] }) {
  const t = setsText[useUiLang()];
  const timed = steps
    .flatMap((parts, i) =>
      parts.map((c) => ({
        name: `${i + 1}${c.partLabel ?? ""}`,
        seconds: c.submission?.secondsTaken ?? null,
        card: c,
      }))
    )
    .filter((t): t is { name: string; seconds: number; card: FlashcardQuestion } => t.seconds !== null);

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
        {t.slowest(slowest.name, t.humanTime(slowest.seconds))}
      </p>

      <ul className="mt-3 flex flex-col gap-1">
        {timed.map((row) => {
          const status = row.card.submission!.status;
          return (
            <li key={row.card.id} className="flex items-center gap-2 text-xs">
              <span className="min-w-8 shrink-0 text-gray-400">{t.questionShort(row.name)}</span>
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

/**
 * What the student goes through one at a time: a multiple-choice question, or
 * a whole written question with all its parts, which share a stem.
 */
function toSteps(cards: FlashcardQuestion[]): FlashcardQuestion[][] {
  const steps: FlashcardQuestion[][] = [];
  const byStem = new Map<string, FlashcardQuestion[]>();
  for (const card of cards) {
    const together = card.stem && byStem.get(card.stem.id);
    if (together) {
      together.push(card);
      continue;
    }
    const step = [card];
    steps.push(step);
    if (card.stem) byStem.set(card.stem.id, step);
  }
  return steps;
}

const isDone = (step: FlashcardQuestion[]) => step.every((c) => c.submission);

export function FlashcardDeck({
  questions,
  studentId,
  bilingual = false,
  initialLanguage = "both",
}: {
  questions: FlashcardQuestion[];
  /** Whose photos these are: a photo upload goes under the student's own folder. */
  studentId: string;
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
  const steps = useMemo(() => toSteps(cards), [cards]);
  const [index, setIndex] = useState(() => Math.max(0, toSteps(questions).findIndex((s) => !isDone(s))));
  const [justCompleted, setJustCompleted] = useState(false);
  // The question just answered wrongly. The pet looks sad about it for a
  // moment, then is back to its usual self - never sad on an old answer.
  const [justWrong, setJustWrong] = useState<string | null>(null);
  useEffect(() => {
    if (!justWrong) return;
    const timer = setTimeout(() => setJustWrong(null), 3000);
    return () => clearTimeout(timer);
  }, [justWrong]);
  const [showCelebration, setShowCelebration] = useState(false);
  // True while an answer is being submitted; navigation is held until it
  // lands, so the result can never be stranded on the server (see AnswerForm).
  const [submitting, setSubmitting] = useState(false);
  // The option ticked but not yet submitted, by question. Held here so it can
  // be ticked under the question or from its enlarged picture.
  const [picks, setPicks] = useState<Record<string, string>>({});

  const total = steps.length;
  const safeIndex = Math.min(index, total - 1);
  const step = steps[safeIndex];
  const q = step[0];
  const written = q.type === "FREE_RESPONSE";
  // A set of written questions only: any of them can be opened at any time,
  // as on a paper, since what is not sent yet is kept.
  const allWritten = steps.every((s) => s[0].type === "FREE_RESPONSE");
  const submission = q.submission;

  // These pages are long: the next question starts at its top.
  const topRef = useRef<HTMLDivElement>(null);
  function show(next: number) {
    setIndex(next);
    if (written || steps[next][0].type === "FREE_RESPONSE") topRef.current?.scrollIntoView({ block: "start" });
  }
  // The card as read in the chosen language. Ids are untouched, so answering
  // in English submits exactly what answering in BM would.
  const view = {
    body: pickBody(q.body, language),
    choices: q.choices.map((c) => ({ ...c, text: pickChoice(c.text, language) })),
    correctAnswerText: q.correctAnswerText && pickChoice(q.correctAnswerText, language),
    explanation: q.explanation && pickBody(q.explanation, language),
  };

  const picked = picks[q.id] ?? null;
  const pick = (choiceId: string) => setPicks((p) => ({ ...p, [q.id]: choiceId }));
  const pictureAnswer =
    !submission && !submitting && !written
      ? { choices: view.choices, picked, onPick: pick }
      : undefined;

  const isLast = safeIndex === total - 1;
  // Why Next is greyed out, in words under it: a phone never shows a tooltip.
  const held = !written && !submission;
  const nextNote = held ? (isLast ? null : t.answerFirst) : isLast ? t.lastCard : null;

  const { setHint } = useQuestionHint();
  useEffect(() => {
    // A question's hints say which part they are for.
    const hints = step.flatMap((c) => c.hints.map((h) => (c.partLabel ? `${c.partLabel} ${h}` : h)));
    setHint(hints.length > 0 ? { questionId: step[0].id, hints } : null);
    return () => setHint(null);
  }, [step, setHint]);

  // Hold the overlay back for a beat so the student reads the result of the
  // answer that finished the set before the curtain comes down on it.
  useEffect(() => {
    if (!justCompleted) return;
    const t = setTimeout(() => setShowCelebration(true), 900);
    return () => clearTimeout(t);
  }, [justCompleted]);

  const progressPct = total > 0 ? ((safeIndex + 1) / total) * 100 : 0;

  const answered = cards.filter((c) => c.submission).length;
  const waiting = cards.filter((c) => c.submission?.status === "PENDING").length;
  const totalMarks = cards.reduce((sum, c) => sum + c.points, 0);
  const marksObtained = cards.reduce((sum, c) => sum + (c.submission?.pointsAwarded ?? 0), 0);
  const complete = total > 0 && answered === cards.length;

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
    landed(next);
    setJustWrong(result.status === "INCORRECT" ? questionId : null);
  }

  function handleSent(sent: Record<string, SentAnswer>) {
    landed(cards.map((c) => (sent[c.id] ? { ...c, submission: { ...sent[c.id] } } : c)));
  }

  // Right or wrong, the card stays put with its result and explanation
  // showing until the student presses Next themselves.
  function landed(next: FlashcardQuestion[]) {
    setCards(next);
    const wasComplete = cards.every((c) => c.submission);
    const nowComplete = next.every((c) => c.submission);
    if (!wasComplete && nowComplete && next.length > 0) {
      setJustCompleted(true);
    }
  }

  const languageSwitch = bilingual && <LanguageSwitch value={language} onChange={chooseLanguage} />;

  return (
    <div ref={topRef} className="scroll-mt-20">
      {showCelebration && (
        <SetCompleteCelebration
          marksObtained={marksObtained}
          totalMarks={totalMarks}
          waiting={waiting}
          onClose={() => setShowCelebration(false)}
        />
      )}

      {complete ? (
        <>
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            {justCompleted && <CelebratingPet className="shrink-0" />}
            <p className="font-medium text-emerald-800">
              {waiting > 0 ? t.setSent(waiting, cards.length, marksObtained) : t.setCompleted(marksObtained, totalMarks)}
            </p>
          </div>
          <TimingSummary steps={steps} />
        </>
      ) : allWritten ? null : (
        <p className="mb-3 inline-flex items-center rounded-full bg-sky-100 px-3 py-1 sm:mb-6 text-sm font-medium text-sky-800">
          {t.answeredOf(answered, cards.length)}
        </p>
      )}

      {allWritten && total > 1 && (
        <QuestionNumbers steps={steps} current={safeIndex} disabled={submitting} onPick={show} />
      )}

      {written ? (
        <WrittenQuestion
          key={q.id}
          number={safeIndex + 1}
          parts={step}
          studentId={studentId}
          language={language}
          languageSwitch={languageSwitch}
          onSent={handleSent}
          onSendingChange={setSubmitting}
        />
      ) : (
        <div
          key={q.id}
          className="animate-card-enter rounded-xl border border-sky-100 bg-white p-4 opacity-100 shadow-sm"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
              {t.cardOf(safeIndex + 1, total, q.points)}
            </span>
            {languageSwitch}
          </div>

          {/* The question can't be selected or copied, so it can't be pasted
              into a chatbot either - the hidden note would show in the paste
              box and simply be deleted. A screenshot still gets round this;
              it's a speed bump, like the blocking on the answer form. */}
          <QuestionText
            text={view.body}
            className="mb-3 select-none font-medium text-gray-900"
            {...blockingHandlers()}
          >
            {/* Still here for AI agents, which read the page rather than the clipboard. */}
            <AiNotice />
          </QuestionText>
          {q.diagramUrl && (
            <QuestionPicture src={q.diagramUrl} alt={t.diagramAlt} answer={pictureAnswer} className="mb-3" />
          )}

          {submission ? (
            <div className="rounded-lg border border-sky-100 bg-sky-50/60 px-3 py-2">
              <div className="flex items-center gap-2">
                {submission.status !== "PENDING" && (
                  <PetFace
                    key={q.id}
                    mood={isCorrect(submission.status) ? "happy" : justWrong === q.id ? "sad" : "content"}
                    className="animate-pet-pop h-7 w-7 shrink-0"
                  />
                )}
                <p className={`text-sm font-medium ${STATUS_TEXT_COLOR[submission.status]}`}>
                  {t.resultMessages[submission.status as keyof typeof t.resultMessages](
                    submission.pointsAwarded
                  )}
                </p>
              </div>
              {submission.status !== "PENDING" && (
                <div className="mt-2 border-t border-sky-200 pt-2 text-sm text-sky-900/80">
                  <div>
                    <span className="font-medium text-sky-950">{t.correctAnswer}</span>{" "}
                    {view.correctAnswerText ? <ChoiceText text={view.correctAnswerText} /> : "—"}
                  </div>
                  {view.explanation && <QuestionText text={view.explanation} className="mt-1" />}
                  {safeIndex < total - 1 && (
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
              choices={view.choices}
              picked={picked}
              onPick={pick}
              onSubmitted={(result) => handleSubmitted(q.id, result)}
              onPendingChange={setSubmitting}
            />
          )}
        </div>
      )}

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
          onClick={() => show(Math.max(0, safeIndex - 1))}
          disabled={safeIndex === 0 || submitting}
          className="rounded-lg border border-sky-200 px-4 py-2 font-medium text-sky-700 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          &larr; {t.previous}
        </button>
        <button
          type="button"
          onClick={() => show(Math.min(total - 1, safeIndex + 1))}
          disabled={isLast || held || submitting}
          aria-describedby={nextNote ? "next-note" : undefined}
          className="rounded-lg border border-sky-200 px-4 py-2 font-medium text-sky-700 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t.next} &rarr;
        </button>
      </div>
      {nextNote && (
        <p id="next-note" className="mt-1.5 text-right text-sm text-gray-600">
          {nextNote}
        </p>
      )}
    </div>
  );
}

/** 1, 2, 3... for a set of written questions: a tick once every part is sent, and a tap opens any of them. */
function QuestionNumbers({
  steps,
  current,
  disabled,
  onPick,
}: {
  steps: FlashcardQuestion[][];
  current: number;
  disabled: boolean;
  onPick: (index: number) => void;
}) {
  const t = setsText[useUiLang()];
  return (
    // Padded, so the current one's ring isn't cut off where a long row scrolls.
    <nav aria-label={t.questionsNav} className="-mx-1 mb-3 flex gap-2 overflow-x-auto p-1">
      {steps.map((step, i) => {
        const done = isDone(step);
        const on = i === current;
        return (
          <button
            key={step[0].id}
            type="button"
            disabled={disabled}
            aria-current={on ? "step" : undefined}
            aria-label={done ? t.questionSent(i + 1) : t.questionN(i + 1)}
            onClick={() => onPick(i)}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border font-semibold ${
              done
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : on
                  ? "border-sky-600 bg-sky-600 text-white"
                  : "border-sky-200 bg-white text-sky-700 hover:bg-sky-50"
            } ${done && on ? "ring-2 ring-sky-600" : ""}`}
          >
            {done ? <TickIcon className="h-5 w-5" /> : i + 1}
          </button>
        );
      })}
    </nav>
  );
}
