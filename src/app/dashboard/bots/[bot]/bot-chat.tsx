"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { answerBotQuestion, nextBotQuestion } from "@/lib/actions/quiz-bots";
import {
  BOT_DAILY_MARK_CAP,
  BOT_DAILY_QUESTION_LIMIT,
  type BotAnsweredView,
  type BotDayState,
  type BotLanguage,
  type BotQuestionView,
  type QuizBot,
} from "@/lib/quiz-bots";
import type { ChapterOption } from "@/lib/syllabus";
import { useUiLang } from "@/components/ui-language";
import { botText } from "@/lib/text/bots";

const LETTERS = ["A", "B", "C", "D"];

type Text = (typeof botText)["en"];

function BotBubble({ emoji, children }: { emoji: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xl">{emoji}</span>
      <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-sm text-gray-800 shadow-sm ring-1 ring-gray-100">
        {children}
      </div>
    </div>
  );
}

function StudentBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-sky-600 px-4 py-2.5 text-sm text-white shadow-sm">
        {children}
      </div>
    </div>
  );
}

function QuestionBody({ q, alt }: { q: BotQuestionView; alt: string }) {
  return (
    <>
      {q.topic && <p className="mb-1 text-xs font-semibold text-sky-600">{q.topic}</p>}
      <p className="whitespace-pre-line">{q.body}</p>
      {q.diagramSvg && (
        // Shown as an image on purpose: an SVG inside <img> cannot run
        // script or fetch anything, whatever Claude wrote into it. It is a
        // data URL, which next/image has nothing to optimise.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(q.diagramSvg)}`}
          alt={alt}
          className="mt-2 w-full max-w-md rounded-lg border border-gray-200 bg-white"
        />
      )}
    </>
  );
}

/** A finished exchange: the question, what the student picked, and the verdict. */
function AnsweredExchange({ q, emoji, t }: { q: BotAnsweredView; emoji: string; t: Text }) {
  return (
    <>
      <BotBubble emoji={emoji}>
        <QuestionBody q={q} alt={t.diagramAlt} />
        <ol className="mt-2 flex flex-col gap-1 text-gray-600">
          {q.choices.map((c, i) => (
            <li key={i} className={i === q.correctIndex ? "font-semibold text-emerald-700" : ""}>
              {LETTERS[i]}. {c}
            </li>
          ))}
        </ol>
      </BotBubble>
      <StudentBubble>
        {LETTERS[q.chosenIndex]}. {q.choices[q.chosenIndex]}
      </StudentBubble>
      <BotBubble emoji={emoji}>
        <p className={`font-semibold ${q.correct ? "text-emerald-700" : "text-rose-700"}`}>
          {q.correct ? t.right(q.pointsAwarded) : t.wrong(LETTERS[q.correctIndex])}
          {q.correct && q.pointsAwarded === 0 && <span className="font-normal text-gray-500">{t.capReached}</span>}
        </p>
        <p className="mt-1 text-gray-700">{q.explanation}</p>
      </BotBubble>
    </>
  );
}

/**
 * Picks what to revise and the language to be asked in. Changing either
 * opens that chapter-and-language's own conversation, carried in the address
 * so a reload or a shared link lands on the same one.
 */
function QuizPickers({
  chapters,
  chapterKey,
  language,
  t,
  disabled,
}: {
  chapters: ChapterOption[];
  chapterKey: string | null;
  language: BotLanguage;
  t: Text;
  disabled: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const forms = [...new Set(chapters.map((c) => c.form))];
  const go = (chapter: string | null, lang: BotLanguage) => {
    const query = new URLSearchParams();
    if (chapter) query.set("chapter", chapter);
    query.set("qlang", lang);
    router.push(`${pathname}?${query}`);
  };
  const select = "min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm disabled:opacity-60";

  return (
    <div className="flex flex-col gap-2 border-b border-sky-100 bg-white px-4 py-2 text-sm sm:flex-row sm:items-center sm:gap-4">
      {chapters.length > 0 && (
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <span className="w-16 shrink-0 font-medium text-gray-600 sm:w-auto">{t.chapterLabel}</span>
          <select
            value={chapterKey ?? ""}
            disabled={disabled}
            onChange={(e) => go(e.target.value || null, language)}
            className={select}
          >
            <option value="">{t.mixed}</option>
            {forms.map((form) => (
              <optgroup key={form} label={form}>
                {chapters
                  .filter((c) => c.form === form)
                  .map((c) => (
                    <option key={c.key} value={c.key}>
                      {t.chapterOption(c.number, c.en, c.ms)}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}
      <label className="flex items-center gap-2 sm:w-56">
        <span className="w-16 shrink-0 font-medium text-gray-600 sm:w-auto">{t.languageLabel}</span>
        <select
          value={language}
          disabled={disabled}
          onChange={(e) => go(chapterKey, e.target.value as BotLanguage)}
          className={select}
        >
          <option value="ms">{t.languageMs}</option>
          <option value="en">{t.languageEn}</option>
          <option value="both">{t.languageBoth}</option>
        </select>
      </label>
    </div>
  );
}

export function BotChat({
  bot,
  chapters,
  chapterKey,
  language,
  initial,
}: {
  bot: QuizBot;
  chapters: ChapterOption[];
  /** The chapter being revised; null for the mixed quiz. */
  chapterKey: string | null;
  /** The language the questions are asked in. */
  language: BotLanguage;
  initial: BotDayState;
}) {
  const t = botText[useUiLang()];
  const [answered, setAnswered] = useState<BotAnsweredView[]>(initial.answered);
  const [pending, setPending] = useState<BotQuestionView | null>(initial.pending);
  const [marksToday, setMarksToday] = useState(initial.marksToday);
  const [limitReached, setLimitReached] = useState(
    !initial.pending && initial.writtenToday >= BOT_DAILY_QUESTION_LIMIT,
  );
  const [error, setError] = useState<string | null>(null);
  const [fetching, startFetch] = useTransition();
  const [answering, startAnswer] = useTransition();
  // Just answered and not yet moved on: the Next button shows instead of a new question.
  const [justAnswered, setJustAnswered] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const asked = useRef(false);

  function fetchNext() {
    setError(null);
    setJustAnswered(false);
    startFetch(async () => {
      const result = await nextBotQuestion(bot.slug, chapterKey, language);
      if (result.error) setError(result.error);
      else if (result.limitReached) setLimitReached(true);
      else if (result.question) setPending(result.question);
    });
  }

  // Opening the chat with nothing waiting asks for the first question.
  useEffect(() => {
    if (asked.current || pending || limitReached) return;
    asked.current = true;
    startFetch(async () => {
      const result = await nextBotQuestion(bot.slug, chapterKey, language);
      if (result.error) setError(result.error);
      else if (result.limitReached) setLimitReached(true);
      else if (result.question) setPending(result.question);
    });
  }, [bot.slug, chapterKey, language, pending, limitReached]);

  // Keep the newest message in view by scrolling the chat box itself, not
  // the page: the box has a fixed height however long the conversation gets.
  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [answered.length, pending, fetching, error, justAnswered]);

  function answer(index: number) {
    if (!pending) return;
    const q = pending;
    setError(null);
    startAnswer(async () => {
      const result = await answerBotQuestion(q.id, index);
      if (result.error) {
        setError(result.error);
        return;
      }
      setAnswered((list) => [
        ...list,
        {
          ...q,
          chosenIndex: index,
          correctIndex: result.correctIndex!,
          correct: !!result.correct,
          explanation: result.explanation ?? "",
          pointsAwarded: result.pointsAwarded ?? 0,
        },
      ]);
      setMarksToday(result.marksToday ?? marksToday);
      setPending(null);
      setJustAnswered(true);
    });
  }

  const capped = marksToday >= BOT_DAILY_MARK_CAP;
  const showNext = justAnswered && !pending && !fetching && !limitReached;

  return (
    // A fixed-height box: the conversation scrolls inside it, so the page
    // never grows with it and the header and Next button stay in reach.
    <div className="flex h-[min(75vh,720px)] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-sky-100 bg-sky-50/60">
      <header className="flex shrink-0 items-center gap-3 border-b border-sky-100 bg-white px-4 py-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-100 text-2xl">
          {bot.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-sky-950">{bot.name}</p>
          <p className="text-xs text-gray-500">{bot.subject}</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            capped ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
          }`}
        >
          {t.marksToday(marksToday, BOT_DAILY_MARK_CAP)}
        </span>
      </header>

      <div className="shrink-0">
        <QuizPickers
          chapters={chapters}
          chapterKey={chapterKey}
          language={language}
          t={t}
          disabled={fetching || answering}
        />
      </div>

      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4">
        <BotBubble emoji={bot.emoji}>{t.hello(bot.name, bot.subject)}</BotBubble>

        {answered.map((q) => (
          <AnsweredExchange key={q.id} q={q} emoji={bot.emoji} t={t} />
        ))}

        {capped && answered.length > 0 && justAnswered && (
          <p className="text-center text-xs text-gray-500">{t.capNote(BOT_DAILY_MARK_CAP)}</p>
        )}

        {pending && (
          <BotBubble emoji={bot.emoji}>
            <QuestionBody q={pending} alt={t.diagramAlt} />
            <div className="mt-3 flex flex-col gap-2">
              {pending.choices.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={answering}
                  onClick={() => answer(i)}
                  className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-left font-medium text-sky-900 hover:bg-sky-100 active:scale-[0.99] disabled:opacity-60"
                >
                  <span className="mr-2 font-bold text-sky-600">{LETTERS[i]}</span>
                  {c}
                </button>
              ))}
            </div>
          </BotBubble>
        )}

        {fetching && (
          <BotBubble emoji={bot.emoji}>
            <span className="animate-pulse text-gray-500">{t.thinking(bot.name)}</span>
          </BotBubble>
        )}

        {limitReached && <BotBubble emoji={bot.emoji}>{t.limitReached(bot.name)}</BotBubble>}

        {error && (
          <div className="flex flex-col items-center gap-2">
            <p className="text-center text-sm font-medium text-rose-700">{error}</p>
            {!pending && !limitReached && (
              <button type="button" onClick={fetchNext} className="text-sm font-semibold text-sky-700 hover:underline">
                {t.retry}
              </button>
            )}
          </div>
        )}
      </div>

      {showNext && (
        <div className="flex shrink-0 justify-center border-t border-sky-100 bg-white px-4 py-3">
          <button
            type="button"
            onClick={fetchNext}
            className="rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98]"
          >
            {t.next}
          </button>
        </div>
      )}
    </div>
  );
}
