"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  closeQuestion,
  finishQuiz,
  getStillToAnswer,
  nextQuestion,
  removePlayer,
} from "@/lib/actions/live";
import {
  ALL_ANSWERED_GRACE_MS,
  CHOICE_STYLES,
  HOST_POLL_MS,
  letterOnly,
  type LiveChoice,
  type LiveStanding,
  type LiveState,
  withRanks,
} from "@/lib/live";
import { secondsUntil, useLiveState, useServerNow } from "@/lib/use-live-state";
import { useKeepAwake } from "@/lib/use-keep-awake";
import { AnswerBreakdownPanel, useShowNames } from "./answer-breakdown";
import { ChoiceText, QuestionText } from "@/components/question-text";
import { MusicButton } from "@/components/music-button";
import { useQuizMusic } from "@/lib/use-quiz-music";

const HOST_MUSIC_TEXT = {
  musicOn: "Music on",
  musicOff: "Music off",
  musicTap: "Click for music",
  musicTurnOff: "Turn music off",
  musicTurnOn: "Turn music on",
};

/**
 * The projector view of a live game, and the host's controls for it.
 *
 * Built to be read from the back of a hall: large type, high contrast, and
 * the join code kept on screen throughout so latecomers can still get in.
 */
export function HostScreen({
  quizId,
  code,
  joinHost,
  joinUrl,
  qrSvg,
}: {
  quizId: string;
  code: string;
  joinHost: string;
  /** The full link players open, code included. */
  joinUrl: string;
  qrSvg: string;
}) {
  const { state, offset, lost, refresh } = useLiveState(code, HOST_POLL_MS);
  const now = useServerNow(offset);
  const [busy, setBusy] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  // The same music as the players' phones, for a room listening to one
  // speaker, and like theirs only while a question is open for answers. Off
  // on its own button; the choice stays on this computer.
  const music = useQuizMusic("host", state?.phase === "QUESTION" && (state.endsAt ?? 0) > now);

  // A laptop left alone while the teacher explains would dim or lock.
  useKeepAwake(!!state && state.phase !== "FINISHED", state ? `${state.phase}:${state.index}` : "");

  const act = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  // Close the question shortly after everyone has answered, rather than making a
  // hall sit through the rest of the clock. Once per question: the ref stops a
  // second poll firing it again before the state catches up.
  const autoClosed = useRef(-1);
  const everyoneIn =
    state?.phase === "QUESTION" &&
    state.players > 0 &&
    state.answered >= state.players &&
    (state.endsAt ?? 0) > now;
  useEffect(() => {
    if (!state || !everyoneIn || autoClosed.current === state.index) return;
    autoClosed.current = state.index;
    void closeQuestion(quizId, state.index, ALL_ANSWERED_GRACE_MS).then(() => refresh());
  }, [everyoneIn, state, quizId, refresh]);

  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.current?.requestFullscreen?.(); // iPhones have none
  };

  const codeSpaced = `${code.slice(0, 3)} ${code.slice(3)}`;

  return (
    <div
      ref={stage}
      // Rounded inside the admin page; the Full screen button turns it into
      // the whole projector image, where the rounding disappears. Full screen
      // does not scroll by itself: without overflow-y-auto, whatever does not
      // fit - the button for the next question, say - could not be reached.
      className="group/stage relative flex min-h-[calc(100dvh-12rem)] flex-col rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-violet-900 px-6 pt-5 text-white [&:fullscreen]:overflow-y-auto [&:fullscreen]:rounded-none"
    >
      {/* Top bar: join details always visible, for whoever arrives late. */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-white/80">
        <span className="text-sm">
          Join at <span className="font-semibold text-white">{joinHost}</span>
        </span>
        <span className="font-mono text-lg font-bold tracking-widest text-white">{codeSpaced}</span>
        {state && state.phase !== "LOBBY" && (
          <span className="text-sm">
            {state.players} player{state.players === 1 ? "" : "s"}
          </span>
        )}
        <span className="ml-auto flex flex-wrap items-center gap-3 text-sm whitespace-nowrap">
          {state && (
            <MusicButton
              status={music.status}
              onToggle={music.toggle}
              text={HOST_MUSIC_TEXT}
              className="bg-white/10 text-white hover:bg-white/20"
            />
          )}
          <CopyLinkButton url={joinUrl} />
          <button onClick={fullscreen} className="rounded-lg bg-white/10 px-3 py-1.5 hover:bg-white/20">
            Full screen
          </button>
          {state && state.phase !== "FINISHED" && (
            <button
              disabled={busy}
              onClick={() => {
                if (confirm("End the game now and show the final results?")) {
                  void act(() => finishQuiz(quizId));
                }
              }}
              className="rounded-lg bg-white/10 px-3 py-1.5 hover:bg-white/20"
            >
              End game
            </button>
          )}
        </span>
      </div>

      {lost && (
        <p role="status" className="mt-3 rounded-xl bg-amber-100 px-4 py-2 text-center font-semibold text-amber-950">
          Connection lost. Reconnecting… The game carries on when it is back.
        </p>
      )}

      <div className="flex flex-1 flex-col pt-6">
        {!state ? (
          <div className="m-auto h-12 w-12 animate-spin rounded-full border-4 border-white/30 border-t-white" />
        ) : (
          <Stage
            quizId={quizId}
            state={state}
            now={now}
            busy={busy}
            qrSvg={qrSvg}
            joinHost={joinHost}
            codeSpaced={codeSpaced}
            onStart={() => act(() => nextQuestion(quizId, -1))}
            onNext={() => act(() => nextQuestion(quizId, state.index))}
            onClose={() => act(() => closeQuestion(quizId, state.index))}
            onFinish={() => act(() => finishQuiz(quizId))}
            onRemove={(id) => act(() => removePlayer(quizId, id))}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Copies the join link, code included, for sending to a class chat when not
 * everyone is in the room. Some browsers (in-app ones on phones especially)
 * refuse the clipboard API, so the older copy command is tried next, and
 * failing both the link is shown in a prompt to copy by hand.
 */
function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      ok = copyWithCommand(url);
    }
    if (!ok) {
      // Some embedded browsers have no prompt either; the link is still in
      // the button's tooltip and the join details on screen.
      try {
        window.prompt("Copy the join link:", url);
      } catch {}
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={() => void copy()}
      title={url}
      aria-live="polite"
      className="rounded-lg bg-white/10 px-3 py-1.5 hover:bg-white/20"
    >
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}

/** The pre-clipboard-API way to copy: select text in a hidden box and copy it. */
function copyWithCommand(text: string): boolean {
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.style.position = "fixed";
  box.style.opacity = "0";
  document.body.appendChild(box);
  box.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    box.remove();
  }
}

/**
 * The bar along the bottom that carries the button to move on. It stays in
 * view however long the page above it is, so the host never hunts for it.
 */
function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-6 mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 rounded-b-3xl bg-indigo-950/95 px-6 py-3 group-[&:fullscreen]/stage:rounded-none">
      {children}
    </div>
  );
}

const primary =
  "ml-auto rounded-2xl bg-white px-8 py-3 text-xl font-bold text-indigo-900 shadow-lg transition hover:bg-indigo-50 disabled:opacity-40";
const secondary = "rounded-xl bg-white/15 px-5 py-2.5 font-semibold text-white hover:bg-white/25";

function Stage({
  quizId,
  state,
  now,
  busy,
  qrSvg,
  joinHost,
  codeSpaced,
  onStart,
  onNext,
  onClose,
  onFinish,
  onRemove,
}: {
  quizId: string;
  state: LiveState;
  now: number;
  busy: boolean;
  qrSvg: string;
  joinHost: string;
  codeSpaced: string;
  onStart: () => void;
  onNext: () => void;
  onClose: () => void;
  onFinish: () => void;
  onRemove: (participantId: string) => void;
}) {
  if (state.phase === "LOBBY") {
    const lobby = state.lobby ?? [];
    return (
      <>
        <div className="flex flex-1 flex-col gap-8 pb-6">
          <div className="flex flex-col items-center gap-8 md:flex-row md:items-center md:justify-center">
            <div
              className="w-64 rounded-3xl bg-white p-4 shadow-2xl sm:w-80 [&>svg]:h-auto [&>svg]:w-full"
              aria-label={`QR code to join at ${joinHost}`}
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <div className="text-center md:text-left">
              <p className="text-lg text-white/70">Scan, or go to</p>
              <p className="text-3xl font-bold">{joinHost}</p>
              <p className="mt-6 text-lg text-white/70">and enter the code</p>
              <p className="font-mono text-7xl font-black tracking-widest sm:text-8xl">{codeSpaced}</p>
              <p className="mt-4 text-white/60">{state.title}</p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-4">
            <p className="text-2xl font-semibold">
              {lobby.length} player{lobby.length === 1 ? "" : "s"} joined
            </p>
            {/* Click a name to remove it - for the name someone thought was funny. */}
            <ul className="flex max-w-5xl flex-wrap justify-center gap-2">
              {lobby.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => {
                      if (confirm(`Remove ${p.name} from the game?`)) onRemove(p.id);
                    }}
                    title="Remove this player"
                    className="animate-card-enter rounded-full bg-white/15 px-4 py-1.5 font-medium hover:bg-rose-500/80"
                  >
                    {p.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <BottomBar>
          <p className="text-white/80">
            {state.total} question{state.total === 1 ? "" : "s"} · {state.secondsPerQuestion} seconds each
          </p>
          <button onClick={onStart} disabled={busy || lobby.length === 0} className={primary}>
            Start quiz ▶
          </button>
        </BottomBar>
      </>
    );
  }

  if (state.phase === "PRE") {
    return (
      <div className="m-auto text-center">
        <p className="text-3xl font-semibold text-white/80">
          Question {state.index + 1} of {state.total}
        </p>
        <p className="mt-4 text-[10rem] leading-none font-black tabular-nums">
          {secondsUntil(state.startsAt, now)}
        </p>
        <p className="mt-2 text-2xl text-white/70">Get ready…</p>
      </div>
    );
  }

  if ((state.phase === "QUESTION" || state.phase === "REVEAL") && state.question) {
    return (
      <Asking
        // Afresh for each question: its picture's shape, who is still to answer.
        key={state.index}
        quizId={quizId}
        state={state}
        question={state.question}
        now={now}
        busy={busy}
        onNext={onNext}
        onClose={onClose}
        onFinish={onFinish}
      />
    );
  }

  if (state.phase === "FINISHED" && state.standings) {
    // Ranked with ties shared, so two players on equal points stand on the
    // same step - and the medal follows the rank, not the position in line.
    const ranked = withRanks(state.standings);
    const [first, second, third] = ranked;
    const rest = ranked.slice(3, 10);
    const medal = (rank: number) => ["🥇", "🥈", "🥉"][rank - 1] ?? "🏅";
    const podium = [
      { p: second, slot: 2, h: "h-40" },
      { p: first, slot: 1, h: "h-56" },
      { p: third, slot: 3, h: "h-28" },
    ];
    return (
      <div className="flex flex-1 flex-col items-center gap-8 pb-6">
        <h2 className="text-4xl font-black">Final results</h2>
        <div className="flex items-end gap-4">
          {podium.map(({ p, slot, h }) =>
            p ? (
              <div key={slot} className="flex w-44 flex-col items-center">
                <span className="text-5xl">{medal(p.rank)}</span>
                <span className="mt-2 w-full truncate text-center text-2xl font-bold">{p.name}</span>
                <span className="text-lg text-white/70 tabular-nums">{p.score.toLocaleString()}</span>
                <div
                  className={`mt-2 flex w-full items-start justify-center rounded-t-2xl bg-white/15 pt-3 text-4xl font-black ${h}`}
                >
                  {p.rank}
                </div>
              </div>
            ) : (
              <div key={slot} className="w-44" />
            )
          )}
        </div>
        {rest.length > 0 && (
          <ol className="grid w-full max-w-3xl gap-2 sm:grid-cols-2">
            {rest.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-2">
                <span className="w-6 font-bold text-white/60">{s.rank}</span>
                <span className="flex-1 truncate font-semibold">{s.name}</span>
                <span className="font-bold tabular-nums">{s.score.toLocaleString()}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="flex flex-wrap justify-center gap-6">
          <Link
            href={`/admin/live/${quizId}/results`}
            className="rounded-xl bg-white/15 px-5 py-2 font-semibold hover:bg-white/25"
          >
            Every player&apos;s answers
          </Link>
          <Link href="/admin/live" className="self-center text-white/70 underline hover:text-white">
            Back to live quizzes
          </Link>
        </div>
      </div>
    );
  }

  return <div className="m-auto h-12 w-12 animate-spin rounded-full border-4 border-white/30 border-t-white" />;
}

/** A question's words, bigger the fewer there are. */
function questionSize(body: string): string {
  if (body.length <= 160) return "text-[clamp(1.5rem,2.5vw,2.75rem)] leading-tight";
  if (body.length <= 420) return "text-[clamp(1.375rem,1.9vw,2.1rem)] leading-snug";
  return "text-[clamp(1.25rem,1.5vw,1.7rem)] leading-snug";
}

/** Names listed at most; a longer list is a room still thinking. */
const STILL_SHOWN = 10;

/** One question on the big screen: open for answers, then with the answer. */
function Asking({
  quizId,
  state,
  question,
  now,
  busy,
  onNext,
  onClose,
  onFinish,
}: {
  quizId: string;
  state: LiveState;
  question: NonNullable<LiveState["question"]>;
  now: number;
  busy: boolean;
  onNext: () => void;
  onClose: () => void;
  onFinish: () => void;
}) {
  const reveal = state.phase === "REVEAL" ? state.reveal : null;
  const left = secondsUntil(state.endsAt, now);
  const last = state.index + 1 >= state.total;
  const [showNames, toggleNames] = useShowNames();
  const [askedNames, setAskedNames] = useState(false);
  // A wide picture goes under the words, across the screen. Any other stands
  // beside them, where it can be as tall as the screen allows.
  const [wide, setWide] = useState(false);
  const beside = !!question.diagramUrl && !wide;
  const letters = letterOnly(question.choices);
  const right = reveal?.correctChoiceId ? (reveal.counts[reveal.correctChoiceId] ?? 0) : 0;
  const standings = reveal && state.standings;

  const picture = (size: string) => question.diagramUrl && (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={question.diagramUrl}
      alt="Diagram for this question"
      onLoad={(e) => {
        const img = e.currentTarget;
        // Small scans are enlarged for the back row, but not until they blur.
        img.style.maxWidth = `min(100%, ${img.naturalWidth * 2.5}px)`;
        setWide(img.naturalWidth > img.naturalHeight * 1.7);
      }}
      className={`mx-auto w-full rounded-md object-contain ${size}`}
    />
  );

  return (
    <>
      <div className="flex flex-1 flex-col gap-5 pb-5 lg:flex-row">
        <div className="flex min-w-0 flex-[3] flex-col gap-4">
          <div className="flex items-center gap-4">
            {!reveal && (
              <span
                className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-[6px] text-4xl font-black tabular-nums ${
                  left <= 5 ? "border-rose-300 bg-rose-600" : "border-white bg-white/15"
                }`}
              >
                {left}
              </span>
            )}
            <div>
              <p className="text-xl text-white/80">
                Question {state.index + 1} of {state.total}
              </p>
              <p className="text-2xl font-bold">
                {reveal
                  ? `${right} of ${state.players} correct`
                  : `${state.answered} of ${state.players} answered`}
              </p>
            </div>
          </div>

          <div
            className={`rounded-2xl bg-white p-6 text-indigo-950 shadow-xl ${beside ? "flex flex-1 flex-col justify-center" : ""}`}
          >
            <QuestionText
              text={question.body}
              className={`font-semibold ${questionSize(question.body)}`}
              tableClassName="text-[0.85em]"
            />
            {/* On a tablet held upright there is no side to stand it on. */}
            {beside ? <div className="lg:hidden">{picture("mt-4 max-h-[36dvh]")}</div> : picture("mt-4 max-h-[34dvh]")}
          </div>

          <Options choices={question.choices} letters={letters} stacked={beside} reveal={reveal} />

          {standings && beside && <TopStrip standings={standings} />}

          {reveal && showNames && (
            <AnswerBreakdownPanel
              quizId={quizId}
              index={state.index}
              choices={question.choices}
              correctChoiceId={reveal.correctChoiceId}
              bringIntoView={askedNames}
            />
          )}
        </div>

        {beside && (
          <div className="hidden min-w-0 flex-[2] items-center self-start rounded-2xl bg-white p-4 shadow-xl lg:sticky lg:top-4 lg:flex">
            {picture("max-h-[calc(100dvh-15rem)]")}
          </div>
        )}
        {standings && !beside && <TopFive standings={standings} />}
      </div>

      <BottomBar>
        {reveal ? (
          <>
            <button
              onClick={() => {
                setAskedNames(!showNames);
                toggleNames();
              }}
              className={secondary}
            >
              {showNames ? "Hide who answered what" : "Show who answered what"}
            </button>
            {last ? (
              <button onClick={onFinish} disabled={busy} className={primary}>
                Final results 🏆
              </button>
            ) : (
              <button onClick={onNext} disabled={busy} className={primary}>
                Next question ▶
              </button>
            )}
          </>
        ) : (
          <>
            <StillToAnswer quizId={quizId} index={state.index} answered={state.answered} players={state.players} />
            <button onClick={onClose} disabled={busy} className={`${secondary} ml-auto`}>
              Stop the clock and show the answer
            </button>
          </>
        )}
      </BottomBar>
    </>
  );
}

function Options({
  choices,
  letters,
  stacked,
  reveal,
}: {
  choices: LiveChoice[];
  letters: boolean;
  /** One under another, where a picture has taken half the width. */
  stacked: boolean;
  reveal: LiveState["reveal"];
}) {
  const counts = reveal?.counts ?? {};
  const most = Math.max(1, ...Object.values(counts));
  return (
    <div className={letters ? "flex gap-3" : stacked ? "grid gap-2" : "grid gap-3 md:grid-cols-2"}>
      {choices.map((c, i) => {
        const style = CHOICE_STYLES[i % CHOICE_STYLES.length];
        const isRight = reveal?.correctChoiceId === c.id;
        const n = counts[c.id] ?? 0;
        return (
          <div
            key={c.id}
            className={`relative flex flex-col justify-center overflow-hidden rounded-2xl text-white shadow-lg transition-opacity ${style.bg} ${
              letters ? "flex-1 px-3 py-5" : stacked ? "px-5 py-2.5" : "px-5 py-4"
            } ${reveal && !isRight ? "opacity-60" : ""} ${isRight ? "ring-4 ring-white" : ""}`}
          >
            {reveal && (
              // How the room split, as a bar behind the text.
              <div
                className="absolute inset-y-0 left-0 bg-black/20 transition-[width] duration-700"
                style={{ width: `${(n / most) * 100}%` }}
              />
            )}
            {letters ? (
              <div className="relative flex items-center justify-center gap-3 text-4xl font-black">
                <span>
                  {isRight && "✓ "}
                  {style.letter}
                </span>
                {reveal && <span className="text-2xl font-bold tabular-nums">{n}</span>}
              </div>
            ) : (
              <div
                className={`relative flex items-center gap-3 leading-snug font-semibold ${
                  stacked ? "text-[clamp(1.125rem,1.45vw,1.7rem)]" : "text-[clamp(1.25rem,1.7vw,1.9rem)]"
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/25">
                  {isRight ? "✓" : style.letter}
                </span>
                <ChoiceText text={c.text} className="min-w-0 flex-1 [&_table]:text-[0.85em]" />
                {reveal && <span className="text-3xl font-black tabular-nums">{n}</span>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function TopFive({ standings }: { standings: LiveStanding[] }) {
  return (
    <aside className="w-full self-start rounded-2xl bg-white/10 p-5 lg:w-80">
      <h2 className="mb-3 text-xl font-bold">Top 5</h2>
      <ol className="flex flex-col gap-2">
        {withRanks(standings)
          .slice(0, 5)
          .map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2">
              <span className="w-6 text-lg font-bold text-white/70">{s.rank}</span>
              <span className="flex-1 truncate text-lg font-semibold">{s.name}</span>
              <span className="text-right">
                <span className="block font-bold tabular-nums">{s.score.toLocaleString()}</span>
                {!!s.gained && <span className="block text-xs text-emerald-300">+{s.gained}</span>}
              </span>
            </li>
          ))}
      </ol>
    </aside>
  );
}

/** The same five in a line, where the picture has the side of the screen. */
function TopStrip({ standings }: { standings: LiveStanding[] }) {
  return (
    <ol aria-label="Top 5" className="flex flex-wrap gap-2">
      {withRanks(standings)
        .slice(0, 5)
        .map((s) => (
          <li key={s.id} className="flex max-w-full items-center gap-2 rounded-xl bg-white/10 px-3 py-1.5">
            <span className="font-bold text-white/70">{s.rank}</span>
            <span className="max-w-40 truncate font-semibold">{s.name}</span>
            <span className="font-bold tabular-nums">{s.score.toLocaleString()}</span>
          </li>
        ))}
    </ol>
  );
}

/**
 * Who the room is waiting for, by name, so the host can call on them - and
 * can tell someone thinking from someone who has left. Only once the list is
 * short enough to read.
 */
function StillToAnswer({
  quizId,
  index,
  answered,
  players,
}: {
  quizId: string;
  index: number;
  answered: number;
  players: number;
}) {
  const waiting = Math.max(0, players - answered);
  const [names, setNames] = useState<string[]>([]);
  const few = waiting > 0 && waiting <= STILL_SHOWN;

  useEffect(() => {
    if (!few) return;
    let cancelled = false;
    getStillToAnswer(quizId, index).then(
      (list) => {
        if (!cancelled) setNames(list);
      },
      () => {} // offline for a moment; the next answer asks again
    );
    return () => {
      cancelled = true;
    };
  }, [few, quizId, index, answered, players]);

  if (waiting === 0) return <p className="font-semibold">Everyone has answered</p>;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="font-semibold">Still to answer ({waiting})</span>
      {few &&
        names.map((n, i) => (
          <span key={`${n}-${i}`} className="max-w-48 truncate rounded-full bg-white/15 px-3 py-1">
            {n}
          </span>
        ))}
    </div>
  );
}
