"use client";

import { useState } from "react";
import { NAME_MAX_LENGTH, type LiveState } from "@/lib/live";
import { LanguageToggle, useUiLang } from "@/components/ui-language";
import { LoginForm } from "@/app/login/login-form";
import { liveText } from "@/lib/text/live";
import type { QuestionLanguage } from "@/lib/bilingual";
import { Card, Screen } from "./screen";

/** Who this browser is logged in as. Worked out on the server (page.tsx). */
export type Viewer =
  | { kind: "nobody" }
  | {
      kind: "student";
      id: string;
      name: string;
      playName: string;
      /** How they read bilingual questions in the practice sets, if they chose. */
      questionLanguage: QuestionLanguage | null;
    }
  /** Staff or a parent: no results are kept for them, so they play as guests. */
  | { kind: "other" };

export type Joined = {
  quizId: string;
  participantId: string;
  token: string;
  name: string;
  /** Joined logged in, so the result is kept. */
  account: boolean;
  answers: Record<number, string>;
};

type Step = "choose" | "login" | "student" | "guest";

/**
 * Joining a game: log in, so the result is kept, or carry on as a guest.
 *
 * The login form is here in the card rather than on the login page, so nobody
 * leaves the game to log in, and a student of one centre who scanned the code
 * on a new phone is not shown the other centre's login page.
 */
export function JoinForm({
  code,
  state,
  viewer,
  onJoined,
}: {
  code: string;
  state: LiveState;
  viewer: Viewer;
  onJoined: (joined: Joined) => void;
}) {
  const lang = useUiLang();
  const t = liveText[lang];
  const start: Step = viewer.kind === "student" ? "student" : viewer.kind === "other" ? "guest" : "choose";
  const [step, setStep] = useState<Step>(start);

  return (
    <Screen tone="sky">
      <div className="mb-3 flex justify-end">
        <LanguageToggle />
      </div>
      <Card>
        <p className="text-xs font-semibold tracking-wide text-sky-600 uppercase">{t.liveQuiz}</p>
        <h1 className="mt-1 text-xl font-bold text-gray-900">{state.title}</h1>
        {state.phase !== "LOBBY" && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{t.lateJoin}</p>
        )}

        {step === "choose" && (
          <div className="mt-4 flex flex-col gap-3">
            <p className="text-sm text-gray-600">{t.howToJoin}</p>
            <button
              type="button"
              onClick={() => setStep("login")}
              className="rounded-2xl bg-sky-600 px-4 py-3 text-white shadow-sm hover:bg-sky-700"
            >
              <span className="block text-lg font-semibold">{t.logIn}</span>
              <span className="block text-sm text-white">{t.logInHint}</span>
            </button>
            <button
              type="button"
              onClick={() => setStep("guest")}
              className="rounded-2xl border-2 border-sky-300 bg-white px-4 py-3 text-sky-800 hover:bg-sky-50"
            >
              <span className="block text-lg font-semibold">{t.asGuest}</span>
              <span className="block text-sm text-gray-500">{t.asGuestHint}</span>
            </button>
          </div>
        )}

        {step === "login" && (
          <div className="mt-5 text-left">
            {/* Back to this page once logged in, which then offers to join
              as that student. */}
            <LoginForm callbackUrl={`/play/${code}`} lang={lang} />
            <p className="mt-4 text-center">
              <TextButton onClick={() => setStep(start)}>{t.back}</TextButton>
            </p>
          </div>
        )}

        {step === "student" && viewer.kind === "student" && (
          <>
            <p className="mt-3 text-sm text-gray-600">{t.loggedInAs(viewer.name)}</p>
            <NameForm code={code} account initial={viewer.playName} onJoined={onJoined} />
            <p className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2">
              <TextButton onClick={() => setStep("login")}>{t.notYou}</TextButton>
              <TextButton onClick={() => setStep("guest")}>{t.asGuest}</TextButton>
            </p>
          </>
        )}

        {step === "guest" && (
          <>
            <p className="mt-3 text-sm text-gray-600">{viewer.kind === "other" ? t.guestStaff : t.guestNote}</p>
            <NameForm code={code} account={false} initial="" onJoined={onJoined} />
            {start !== "guest" && (
              <p className="mt-4">
                <TextButton onClick={() => setStep(start)}>{t.back}</TextButton>
              </p>
            )}
          </>
        )}

        <p className="mt-4 text-xs text-gray-400">{t.playing(state.players)}</p>
      </Card>
    </Screen>
  );
}

/** The name for the big screen, and the button that joins. */
function NameForm({
  code,
  account,
  initial,
  onJoined,
}: {
  code: string;
  account: boolean;
  initial: string;
  onJoined: (joined: Joined) => void;
}) {
  const t = liveText[useUiLang()];
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
          const res = await fetch(`/api/live/${code}/join`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, account }),
          });
          const body = await res.json().catch(() => ({}));
          if (!res.ok) setError(body.error ?? t.joinFailed);
          else onJoined(body);
        } catch {
          setError(t.joinOffline);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-gray-500">{t.nameOnScreen}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={NAME_MAX_LENGTH}
          // Not for a student: their name is already in, and focusing it
          // would open the keyboard over the button they need.
          autoFocus={!account}
          autoComplete="nickname"
          placeholder={t.yourName}
          className="w-full rounded-2xl border-2 border-sky-200 px-4 py-3 text-center text-xl text-sky-950 outline-none focus:border-sky-500"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-rose-600">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || !name.trim()}
        className="rounded-2xl bg-sky-600 py-3 text-lg font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-40"
      >
        {busy ? t.joining : t.join}
      </button>
    </form>
  );
}

function TextButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="py-1 text-sm font-medium text-sky-700 underline">
      {children}
    </button>
  );
}
