"use client";

import { useCallback, useEffect, useState } from "react";
import { useUiLang } from "@/components/ui-language";
import type { QuestionLanguage } from "@/lib/bilingual";
import { fetchWithTimeout } from "@/lib/fetch-timeout";
import type { LiveMissed } from "@/lib/live";
import { liveText } from "@/lib/text/live";
import { AnswerCompare, inLanguage } from "./question-parts";

const TRIES = 3;

type Loaded = { asked: number; missed: LiveMissed[] };

/**
 * The questions this player got wrong or left, on the final screen. Each opens
 * to the question with their answer and the right one. No explanation: the
 * teacher gives that.
 */
export function Review({ code, token, language }: { code: string; token: string; language: QuestionLanguage }) {
  const t = liveText[useUiLang()];
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState<number | null>(null);

  const load = useCallback(
    async (signal: { stopped: boolean }) => {
      for (let i = 0; i < TRIES; i++) {
        // Every phone reaches this screen in the same second, so they spread out.
        await new Promise((done) => setTimeout(done, i * 2000 + Math.random() * 1200));
        if (signal.stopped) return;
        try {
          const res = await fetchWithTimeout(
            `/api/live/${code}/review`,
            { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) },
            8_000
          );
          if (signal.stopped) return;
          if (res.ok) {
            setData((await res.json()) as Loaded);
            return;
          }
          // Not this player's to see (they moved to another phone): no list.
          if (res.status === 403) return;
        } catch {
          /* try again */
        }
      }
      if (!signal.stopped) setFailed(true);
    },
    [code, token]
  );

  useEffect(() => {
    const signal = { stopped: false };
    const first = setTimeout(() => void load(signal), 0);
    return () => {
      signal.stopped = true;
      clearTimeout(first);
    };
  }, [load, attempt]);

  if (failed) {
    return (
      <p className="mt-4 text-sm text-gray-600">
        {t.reviewFailed}{" "}
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
          className="font-medium text-sky-700 underline"
        >
          {t.tryAgain}
        </button>
      </p>
    );
  }
  if (!data || data.asked === 0) return null;
  if (data.missed.length === 0) {
    return <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 font-semibold text-emerald-800">{t.allRight}</p>;
  }

  return (
    <section className="mt-4 rounded-2xl border-2 border-sky-200 px-3 pt-3 pb-1 text-left">
      <h2 className="font-bold text-sky-800">{t.review(data.missed.length)}</h2>
      <ul className="divide-y divide-gray-200">
        {data.missed.map((q) => {
          const shown = inLanguage(q, language);
          const isOpen = open === q.index;
          return (
            <li key={q.index}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : q.index)}
                className="flex min-h-11 w-full items-center gap-2 py-2 text-left"
              >
                <span className="w-9 shrink-0 text-sm font-bold text-rose-700">Q{q.index + 1}</span>
                <span className="line-clamp-2 min-w-0 flex-1 text-sm text-gray-900">{stemOf(shown.body)}</span>
                <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 text-gray-500 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
              {isOpen && (
                <div className="pb-3">
                  <AnswerCompare question={shown} chosenId={q.chosenId} correctId={q.correctChoiceId} />
                  {q.chosenId === null && <p className="mt-2 text-sm text-gray-600">{t.noAnswer}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The question itself, without a passage stacked above it. */
function stemOf(body: string): string {
  return body.split("──────────").pop()!.replace(/\s+/g, " ").trim();
}
