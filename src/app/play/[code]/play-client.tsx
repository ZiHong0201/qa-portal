"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ANSWER_GRACE_MS,
  PLAYER_POLL_MS,
  type LiveState,
  rankIn,
  withRanks,
} from "@/lib/live";
import { secondsUntil, useLiveState, useServerNow } from "@/lib/use-live-state";
import { useUiLang } from "@/components/ui-language";
import { dateLocale } from "@/lib/i18n";
import { liveText } from "@/lib/text/live";
import { QuestionText } from "@/components/question-text";
import { MusicButton } from "@/components/music-button";
import { useAnswerSound, useQuizMusic } from "@/lib/use-quiz-music";
import { useAnswerSender, type PendingAnswer } from "@/lib/use-answer-sender";
import { useKeepAwake } from "@/lib/use-keep-awake";
import type { QuestionLanguage } from "@/lib/bilingual";
import { JoinForm, type Viewer } from "./join-form";
import {
  AnswerCompare,
  ClockRing,
  LanguagePills,
  LivePicture,
  LostBanner,
  OptionButtons,
  inLanguage,
  useQuestionLanguage,
} from "./question-parts";
import { Review } from "./review";
import { Card, Screen } from "./screen";

/**
 * A player's phone. Guest or logged in, the token handed back when they join
 * is kept in this browser with their name, so a refresh or a dropped
 * connection puts the player straight back where they were.
 */

type Identity = {
  quizId: string;
  participantId: string;
  token: string;
  name: string;
  /** Joined logged in, so the result is kept. Missing on older joins: a guest. */
  account?: boolean;
  /** Server time of joining, to ignore lobby lists older than the join. */
  joinedAt: number;
};

// Storage is best-effort: private browsing can refuse it, and the game still
// has to work for that tab - it just will not survive a refresh.
function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* see read() */
  }
}

const noopSubscribe = () => () => {};

export function PlayClient({
  code,
  viewer,
  resultsHref,
}: {
  code: string;
  viewer: Viewer;
  /** The student's saved results, at their own centre's address. */
  resultsHref: string;
}) {
  const { state, missing, offset, lost } = useLiveState(code, PLAYER_POLL_MS);
  const now = useServerNow(offset);
  const t = liveText[useUiLang()];

  // Nothing from localStorage is rendered until hydration is over, so the
  // server's HTML and the first client render match.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const idKey = `live:${code}`;
  const [identity, setIdentity] = useState<Identity | null>(() =>
    typeof window === "undefined" ? null : read<Identity>(idKey)
  );
  // Only answers the server has taken; one still on its way is `sender.pending`.
  const [answers, setAnswers] = useState<Record<number, string>>(() =>
    typeof window === "undefined" ? {} : (read<Record<number, string>>(`${idKey}:answers`) ?? {})
  );
  const latest = useRef<Record<number, string> | null>(null);
  const [kicked, setKicked] = useState(false);
  // The same student has since joined on another phone.
  const [elsewhere, setElsewhere] = useState(false);
  // Named by question, so it never shows over the next one.
  const [answerError, setAnswerError] = useState<{ index: number; text: string } | null>(null);
  const keep = (next: Record<number, string>) => {
    latest.current = next;
    write(`${idKey}:answers`, next);
    setAnswers(next);
  };
  const sender = useAnswerSender(code, {
    delivered: ({ index, choiceId }) => keep({ ...(latest.current ?? answers), [index]: choiceId }),
    refused: ({ index }, status, message) => {
      if (status === 403) setKicked(true);
      if (status === 401) setElsewhere(true);
      setAnswerError({ index, text: message ?? (status === null ? t.answerOffline : t.answerFailed) });
    },
  });
  const [language, setLanguage] = useQuestionLanguage(viewer.kind === "student" ? viewer.questionLanguage : null);

  const playing = !!state && !!identity && identity.quizId === state.quizId && state.phase !== "FINISHED";
  useKeepAwake(playing, state ? `${state.phase}:${state.index}` : "");

  if (!hydrated || (!state && !missing)) {
    return (
      <Screen tone="sky">
        <Spinner />
        {hydrated && lost && <LostBanner answerWaiting={false} />}
      </Screen>
    );
  }

  if (missing || !state) {
    return (
      <Screen tone="slate">
        <Card>
          <h1 className="text-xl font-bold text-gray-900">{t.noQuiz(code)}</h1>
          <p className="mt-2 text-sm text-gray-500">{t.checkCode}</p>
          <Link href="/play" className="mt-4 inline-block font-medium text-sky-700 underline">
            {t.differentCode}
          </Link>
        </Card>
      </Screen>
    );
  }

  // A stored identity for an older game that used the same code is not ours.
  const me = identity && identity.quizId === state.quizId ? identity : null;

  // Removed by the host: the lobby or the standings stop listing us. The
  // lobby check waits until the state is newer than our join, because the
  // CDN can hand back a copy from the second before we arrived.
  const listed = state.lobby ?? state.standings;
  const removed =
    !!me &&
    (kicked || (!!listed && state.serverNow > me.joinedAt + 1000 && !listed.some((p) => p.id === me.participantId)));

  const forget = () => {
    write(idKey, null);
    write(`${idKey}:answers`, null);
    setIdentity(null);
    latest.current = {};
    setAnswers({});
    setKicked(false);
    setElsewhere(false);
  };

  if (me && elsewhere) {
    return (
      <Screen tone="slate">
        <Card>
          <h1 className="text-xl font-bold text-gray-900">{t.elsewhereTitle}</h1>
          <p className="mt-2 text-sm text-gray-500">{t.elsewhereBody}</p>
          {state.phase !== "FINISHED" && (
            <button onClick={forget} className="mt-4 font-medium text-sky-700 underline">
              {t.playHere}
            </button>
          )}
        </Card>
      </Screen>
    );
  }

  if (removed) {
    return (
      <Screen tone="slate">
        <Card>
          <h1 className="text-xl font-bold text-gray-900">{t.removedTitle}</h1>
          <p className="mt-2 text-sm text-gray-500">{t.removedBody}</p>
          {state.phase !== "FINISHED" && (
            <button onClick={forget} className="mt-4 font-medium text-sky-700 underline">
              {t.joinDifferentName}
            </button>
          )}
        </Card>
      </Screen>
    );
  }

  if (!me) {
    if (state.phase === "FINISHED") {
      return (
        <Screen tone="slate">
          <Card>
            <h1 className="text-xl font-bold text-gray-900">{t.finishedTitle}</h1>
            <p className="mt-2 text-sm text-gray-500">{state.title}</p>
          </Card>
        </Screen>
      );
    }
    return (
      <JoinForm
        // Logging in, or in as someone else, starts the card afresh.
        key={viewer.kind === "student" ? viewer.id : viewer.kind}
        code={code}
        state={state}
        viewer={viewer}
        onJoined={({ answers: given, ...id }) => {
          const full = { ...id, joinedAt: Date.now() + offset };
          write(idKey, full);
          keep(given);
          setIdentity(full);
        }}
      />
    );
  }

  // Answers can be changed until the question closes. The sender keeps at it
  // through a dropped connection for as long as the server would still take it.
  const pending = sender.pending;
  const submit = (index: number, choiceId: string) => {
    const now = pending?.index === index ? pending.choiceId : answers[index];
    if (now === choiceId) return;
    setAnswerError(null);
    sender.send({
      token: me.token,
      index,
      choiceId,
      until: (state.endsAt ?? 0) - offset + ANSWER_GRACE_MS,
    });
  };

  return (
    <Game
      state={state}
      now={now}
      me={me}
      code={code}
      chosen={answers[state.index] ?? null}
      pending={pending?.index === state.index ? pending : null}
      lost={lost || sender.retrying}
      error={answerError?.index === state.index ? answerError.text : null}
      language={language}
      onLanguage={setLanguage}
      onAnswer={submit}
      resultsHref={resultsHref}
    />
  );
}

function Game({
  state,
  now,
  me,
  code,
  chosen,
  pending,
  lost,
  error,
  language,
  onLanguage,
  onAnswer,
  resultsHref,
}: {
  state: LiveState;
  now: number;
  me: Identity;
  code: string;
  /** What the server has as this player's answer. */
  chosen: string | null;
  /** A newer choice still on its way there. */
  pending: PendingAnswer | null;
  lost: boolean;
  error: string | null;
  language: QuestionLanguage;
  onLanguage: (lang: QuestionLanguage) => void;
  onAnswer: (index: number, choiceId: string) => void;
  resultsHref: string;
}) {
  const lang = useUiLang();
  const t = liveText[lang];
  const num = (n: number) => n.toLocaleString(dateLocale(lang));
  // Music only while a question is open for answers; quiet while waiting.
  const answering = state.phase === "QUESTION" && !!state.question && (state.endsAt ?? 0) > now;
  const music = useQuizMusic("player", answering);
  // A cheer or a sad trombone as the answer is revealed; nothing for someone
  // who did not answer.
  const reveal = state.phase === "REVEAL" ? state.reveal : null;
  const mine = state.standings?.find((s) => s.id === me.participantId);
  // Points mean the right answer is on record, even if the reply that said so
  // was lost on the way back to this phone.
  const right = !!reveal && ((mine?.gained ?? 0) > 0 || (!!chosen && chosen === reveal.correctChoiceId));
  useAnswerSound(
    music.on,
    reveal ? `${state.quizId}:${state.index}` : null,
    right ? "right" : reveal && chosen ? "wrong" : null
  );
  const banner = lost ? <LostBanner answerWaiting={!!pending} /> : null;
  const header = (
    <div className="mb-3 flex items-center justify-between gap-3 text-sm text-white/90">
      <span className="min-w-0 truncate font-medium">{me.name}</span>
      <span className="flex shrink-0 items-center gap-3">
        {state.index >= 0 && (
          <span className="whitespace-nowrap">
            {state.index + 1} / {state.total}
          </span>
        )}
        <MusicButton
          status={music.status}
          onToggle={music.toggle}
          text={t}
          className="bg-white/20 text-white hover:bg-white/30"
        />
      </span>
    </div>
  );

  if (state.phase === "LOBBY") {
    return (
      <Screen tone="sky">
        {header}
        <Card>
          <div className="text-5xl">✓</div>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">{t.youreIn}</h1>
          <p className="mt-1 text-gray-600">{t.lookForName}</p>
          <p className="mt-6 text-sm text-gray-400">{t.waiting(state.players)}</p>
          <PulseDots />
        </Card>
        {banner}
      </Screen>
    );
  }

  if (state.phase === "PRE") {
    return (
      <Screen tone="indigo">
        {header}
        <Card>
          <p className="text-sm font-semibold tracking-wide text-indigo-600 uppercase">
            {t.questionOf(state.index + 1, state.total)}
          </p>
          <p className="mt-3 text-6xl font-bold text-gray-900 tabular-nums">
            {secondsUntil(state.startsAt, now)}
          </p>
          <p className="mt-2 text-gray-500">{t.getReady}</p>
        </Card>
        {banner}
      </Screen>
    );
  }

  if (state.phase === "QUESTION" && state.question) {
    const total = state.secondsPerQuestion * 1000;
    const left = Math.max(0, (state.endsAt ?? now) - now);
    const seconds = secondsUntil(state.endsAt, now);
    // The phone locks at the deadline by its corrected clock. The server takes
    // answers a moment longer, but a button that still works after the
    // countdown shows 0 would look like a bug.
    const timeUp = left <= 0;
    const question = inLanguage(state.question, language);
    const picked = pending?.choiceId ?? chosen;
    const pick = (choiceId: string) => onAnswer(state.index, choiceId);

    return (
      <Screen tone="indigo" align="top">
        {header}
        <div className="mb-3 flex items-center gap-3 text-white">
          <ClockRing seconds={seconds} fraction={left / total} />
          <div className="min-w-0 flex-1 text-sm leading-tight">
            <p className="font-semibold">{t.secondsLeft(seconds)}</p>
            <p>{t.answeredCount(state.answered, state.players)}</p>
          </div>
          {question.bilingual && <LanguagePills value={language} onChange={onLanguage} />}
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-lg">
          <QuestionText
            text={question.body}
            className="max-h-[45dvh] overflow-y-auto text-[1.05rem] leading-snug font-medium text-gray-900"
            tableClassName="text-sm"
          />
          {question.diagramUrl && (
            <LivePicture
              // Starts closed for each question, whatever the last one's was.
              key={state.index}
              src={question.diagramUrl}
              choices={question.choices}
              answer={timeUp ? undefined : { choices: question.choices, picked, onPick: pick }}
              clock={<ClockRing small seconds={seconds} fraction={left / total} />}
            />
          )}
        </div>

        <OptionButtons choices={question.choices} chosen={picked} timeUp={timeUp} onPick={pick} />

        <p className={`mt-3 text-center text-sm text-white ${banner ? "pb-20" : ""}`} role="status">
          {error ??
            (timeUp
              ? picked
                ? pending
                  ? t.sending
                  : t.timeUpAnswered
                : t.timeUp
              : pending
                ? t.sending
                : picked
                  ? t.answerIn
                  : "")}
        </p>
        {banner}
      </Screen>
    );
  }

  if (state.phase === "REVEAL" && state.reveal && state.standings) {
    const rank = rankIn(state.standings, me.participantId);
    const place = mine && rank && (
      <p className="mt-4 rounded-xl bg-gray-50 px-3 py-2 text-gray-700">
        <span className="font-semibold">{t.rank(rank)}</span>
        {t.outOf(state.standings.length)} · {num(mine.score)} {t.pts}
      </p>
    );

    return (
      <Screen tone={right ? "emerald" : "rose"}>
        {header}
        <Card>
          <div className="text-4xl">{right ? "🎉" : chosen ? "✗" : "⏱"}</div>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            {right ? t.correct : chosen ? t.notThisTime : t.noAnswer}
          </h1>
          {right && mine?.gained ? (
            <p className="mt-1 text-3xl font-bold text-emerald-600">+{num(mine.gained)}</p>
          ) : null}
          {!right && error && <p className="mt-1 text-sm text-gray-600">{error}</p>}
          {!right && state.question && (
            <div className="mt-3">
              <AnswerCompare
                question={inLanguage(state.question, language)}
                chosenId={chosen}
                correctId={state.reveal.correctChoiceId}
              />
            </div>
          )}
          {place}
          <p className="mt-3 text-xs text-gray-400">
            {state.index + 1 >= state.total ? t.finalComing : t.nextComing}
          </p>
        </Card>
        {banner}
      </Screen>
    );
  }

  if (state.phase === "FINISHED" && state.standings) {
    const rank = rankIn(state.standings, me.participantId);
    return (
      <Screen tone="amber">
        {header}
        <Card>
          <p className="text-sm font-semibold tracking-wide text-amber-600 uppercase">{t.finalResults}</p>
          {rank && (
            <>
              <div className="mt-2 text-5xl">{rank === 1 ? "🏆" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : "⭐"}</div>
              <h1 className="mt-2 text-3xl font-bold text-gray-900">{t.place(rank)}</h1>
              <p className="text-gray-600">
                {mine && num(mine.score)} {t.pts} · {t.players(state.standings.length)}
              </p>
            </>
          )}
          <ol className="mt-5 flex flex-col gap-1 text-left">
            {withRanks(state.standings).slice(0, 3).map((s) => (
              <li
                key={s.id}
                className={`flex justify-between rounded-lg px-3 py-1.5 ${s.id === me.participantId ? "bg-amber-100" : "bg-gray-50"}`}
              >
                <span className="truncate">
                  {["🥇", "🥈", "🥉"][s.rank - 1]} {s.name}
                </span>
                <span className="font-semibold tabular-nums">{num(s.score)}</span>
              </li>
            ))}
          </ol>
          {state.standings.length > 3 && (
            // Everyone, not just the podium: most of a hall is not in the top
            // three, and wants to see where their friends came.
            <details className="mt-3 text-left">
              <summary className="cursor-pointer text-center text-sm font-medium text-amber-700">
                {t.allPlayers(state.standings.length)}
              </summary>
              <ol className="mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto">
                {withRanks(state.standings).map((s) => (
                  <li
                    key={s.id}
                    className={`flex justify-between gap-2 rounded-lg px-3 py-1 text-sm ${
                      s.id === me.participantId ? "bg-amber-100 font-semibold" : ""
                    }`}
                  >
                    <span className="truncate">
                      <span className="mr-2 text-gray-400 tabular-nums">{s.rank}</span>
                      {s.name}
                    </span>
                    <span className="tabular-nums">{num(s.score)}</span>
                  </li>
                ))}
              </ol>
            </details>
          )}
          <Review code={code} token={me.token} language={language} />
          {me.account ? (
            <div className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <p className="font-semibold">✓ {t.savedToAccount}</p>
              <Link href={resultsHref} className="font-medium underline">
                {t.seeMyResults}
              </Link>
            </div>
          ) : (
            <p className="mt-4 text-xs text-gray-500">{t.guestNotSaved}</p>
          )}
          <p className="mt-4 text-xs text-gray-400">{t.thanks}</p>
        </Card>
      </Screen>
    );
  }

  // A question deleted mid-game, or a state between polls.
  return (
    <Screen tone="indigo">
      {header}
      <Spinner />
      {banner}
    </Screen>
  );
}

function Spinner() {
  return (
    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-white/40 border-t-white" />
  );
}

function PulseDots() {
  return (
    <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
      {[0, 150, 300].map((d) => (
        <span
          key={d}
          className="h-2 w-2 animate-pulse rounded-full bg-sky-400"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </div>
  );
}
