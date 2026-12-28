"use client";

import { useSyncExternalStore } from "react";
import { QuestionPicture, type PictureAnswer } from "@/app/dashboard/sets/[id]/question-picture";
import { ChoiceText, QuestionText } from "@/components/question-text";
import { useUiLang } from "@/components/ui-language";
import { isQuestionLanguage, pickBody, pickChoice, type QuestionLanguage } from "@/lib/bilingual";
import { CHOICE_STYLES, letterOnly, type LiveChoice } from "@/lib/live";
import { liveText } from "@/lib/text/live";
import { setsText } from "@/lib/text/sets";

// What the question, reveal and review screens of a player's phone share.

/* ------------------------------ language ------------------------------ */

const LANG_KEY = "live:questionLanguage";
const langListeners = new Set<() => void>();
/** For a browser that refuses storage: the choice lasts as long as the page. */
let langHere: QuestionLanguage | null = null;

function readLang(): QuestionLanguage | null {
  if (langHere) return langHere;
  try {
    const kept = localStorage.getItem(LANG_KEY);
    return isQuestionLanguage(kept) ? kept : null;
  } catch {
    return null;
  }
}

function subscribeLang(listener: () => void) {
  langListeners.add(listener);
  return () => {
    langListeners.delete(listener);
  };
}

/**
 * Which language of a bilingual question this phone shows. Starts from what
 * the student last chose here, then from the choice kept on their account by
 * the practice sets, and otherwise shows both, as the big screen does.
 */
export function useQuestionLanguage(account: QuestionLanguage | null) {
  const kept = useSyncExternalStore(subscribeLang, readLang, () => null);
  const choose = (lang: QuestionLanguage) => {
    langHere = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* see langHere */
    }
    langListeners.forEach((l) => l());
  };
  return [kept ?? account ?? "both", choose] as const;
}

export function LanguagePills({
  value,
  onChange,
}: {
  value: QuestionLanguage;
  onChange: (lang: QuestionLanguage) => void;
}) {
  const t = setsText[useUiLang()];
  return (
    <div role="group" aria-label={t.questionLanguage} className="flex shrink-0 rounded-full bg-white/20 p-0.5 text-xs">
      {(["ms", "en", "both"] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={value === lang}
          onClick={() => onChange(lang)}
          className={`min-h-8 rounded-full px-2.5 font-semibold ${
            value === lang ? "bg-white text-indigo-700" : "text-white"
          }`}
        >
          {t.questionLanguageLabels[lang]}
        </button>
      ))}
    </div>
  );
}

type Asked = { body: string; diagramUrl: string | null; bilingual: boolean; choices: LiveChoice[] };

/** The question in the language chosen; as written when it has only one. */
export function inLanguage<T extends Asked>(question: T, lang: QuestionLanguage): T {
  if (!question.bilingual || lang === "both") return question;
  return {
    ...question,
    body: pickBody(question.body, lang),
    choices: question.choices.map((c) => ({ ...c, text: pickChoice(c.text, lang) })),
  };
}

/* ------------------------------- clock -------------------------------- */

/** Seconds left, big, inside a ring that runs down. */
export function ClockRing({ seconds, fraction, small = false }: { seconds: number; fraction: number; small?: boolean }) {
  const r = 20;
  const around = 2 * Math.PI * r;
  const hurry = seconds <= 5;
  // On the white bar of the enlarged picture the ring is dark instead.
  const ink = small ? (hurry ? "text-rose-600" : "text-indigo-700") : "text-white";
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full ${small ? "h-11 w-11" : "h-12 w-12"} ${ink} ${
        hurry && !small ? "bg-rose-600" : ""
      }`}
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" fill="none" stroke="currentColor" strokeWidth={4} aria-hidden>
        <circle cx={24} cy={24} r={r} opacity={0.3} />
        <circle
          cx={24}
          cy={24}
          r={r}
          strokeLinecap="round"
          strokeDasharray={around}
          strokeDashoffset={around * (1 - Math.min(1, Math.max(0, fraction)))}
        />
      </svg>
      <span className="text-lg font-black tabular-nums">{seconds}</span>
    </span>
  );
}

/* -------------------------- right and wrong --------------------------- */

/** The question again, with what the player chose and what was right. */
export function AnswerCompare({
  question,
  chosenId,
  correctId,
}: {
  question: Asked;
  chosenId: string | null;
  correctId: string | null;
}) {
  const t = liveText[useUiLang()];
  const at = (id: string | null) => question.choices.findIndex((c) => c.id === id);
  const chosen = at(chosenId);
  const correct = at(correctId);
  return (
    <div className="text-left">
      <QuestionText
        text={question.body}
        className="max-h-[30dvh] overflow-y-auto text-[0.95rem] text-gray-800"
        tableClassName="text-sm"
      />
      {question.diagramUrl && (
        <QuestionPicture
          // A new picture for each question, so an enlarged one never carries over.
          key={question.diagramUrl}
          src={question.diagramUrl}
          alt={t.diagramAlt}
          compact
          className="mt-2"
        />
      )}
      <div className="mt-3 flex flex-col gap-2">
        {chosen >= 0 && chosen !== correct && (
          <Picked right={false} label={t.yourAnswer} question={question} index={chosen} />
        )}
        {correct >= 0 && <Picked right label={t.correctAnswer} question={question} index={correct} />}
      </div>
    </div>
  );
}

function Picked({
  right,
  label,
  question,
  index,
}: {
  right: boolean;
  label: string;
  question: Asked;
  index: number;
}) {
  const { letter } = CHOICE_STYLES[index % CHOICE_STYLES.length];
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2 ${
        right ? "border-emerald-600 bg-emerald-50" : "border-rose-600 bg-rose-50"
      }`}
    >
      <span
        aria-hidden
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${right ? "bg-emerald-600" : "bg-rose-600"}`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          <path d={right ? "M5 12.5 10 17.5 19 7" : "M6 6l12 12M18 6 6 18"} />
        </svg>
      </span>
      <div className="min-w-0 text-gray-900">
        <p className={`text-xs font-semibold ${right ? "text-emerald-700" : "text-rose-700"}`}>{label}</p>
        <div className="text-[0.95rem]">
          {letterOnly(question.choices) ? (
            letter
          ) : (
            <>
              {letter}. <ChoiceText text={question.choices[index].text} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- options ------------------------------ */

/** The options as coloured buttons; a single row when they are only letters. */
export function OptionButtons({
  choices,
  chosen,
  timeUp,
  onPick,
}: {
  choices: LiveChoice[];
  chosen: string | null;
  timeUp: boolean;
  onPick: (choiceId: string) => void;
}) {
  const letters = letterOnly(choices);
  return (
    <div className={letters ? "mt-3 flex gap-2" : "mt-3 flex flex-col gap-2"}>
      {choices.map((c, i) => {
        const style = CHOICE_STYLES[i % CHOICE_STYLES.length];
        const mine = chosen === c.id;
        return (
          <button
            key={c.id}
            type="button"
            disabled={timeUp}
            aria-pressed={mine}
            onClick={() => onPick(c.id)}
            // Still tappable after choosing: another option replaces the
            // answer until the clock runs out.
            className={`rounded-2xl text-white shadow-md transition-all ${style.bg} ${
              letters
                ? "flex h-16 flex-1 items-center justify-center text-2xl font-bold"
                : "flex items-center gap-3 px-4 py-3 text-left"
            } ${mine ? "ring-4 ring-white" : chosen || timeUp ? "opacity-70" : ""} ${
              timeUp ? "" : `${style.hover} active:scale-[0.98]`
            }`}
          >
            {letters ? (
              style.letter
            ) : (
              <>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/25 font-bold">
                  {style.letter}
                </span>
                <ChoiceText text={c.text} className="min-w-0 font-medium" />
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** The question's picture, sized so the options fit under it. */
export function LivePicture({
  src,
  choices,
  answer,
  clock,
}: {
  src: string;
  choices: LiveChoice[];
  answer?: PictureAnswer;
  clock: React.ReactNode;
}) {
  const t = liveText[useUiLang()];
  return (
    <QuestionPicture
      src={src}
      alt={t.diagramAlt}
      compact={!letterOnly(choices)}
      className="mt-2"
      answer={answer}
      aside={clock}
    />
  );
}

/* -------------------------------- lost -------------------------------- */

/** Along the bottom of the screen while the phone is out of touch. */
export function LostBanner({ answerWaiting }: { answerWaiting: boolean }) {
  const t = liveText[useUiLang()];
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950 shadow-xl"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 animate-pulse" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
        <path d="M3 9a13 13 0 0 1 18 0M6.5 12.8a8 8 0 0 1 11 0M10 16.4a3 3 0 0 1 4 0M12 20h.01" />
      </svg>
      <div className="text-sm">
        <p className="font-semibold">{t.lostTitle}</p>
        <p>{answerWaiting ? t.lostAnswer : t.lostWait}</p>
      </div>
    </div>
  );
}
