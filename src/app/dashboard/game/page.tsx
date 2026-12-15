import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getUiLang } from "@/lib/i18n.server";
import { viewerBase } from "@/lib/front-door.server";
import { ANSWERS_TO_UNLOCK, statusFor } from "@/lib/minigame";
import { answeredToday, bestScore, isMinigameEnabled, playToday } from "@/lib/minigame.server";
import { minigameText } from "@/lib/text/minigame";
import { ElectronCatch } from "./electron-catch";

export default async function GamePage() {
  const session = await auth();
  if (session?.user.role !== "STUDENT") redirect("/dashboard");
  // Hidden until the super admin switches it on.
  if (!(await isMinigameEnabled())) redirect(`${await viewerBase()}/dashboard`);
  const studentId = session.user.id;
  const [base, lang, answered, play, best] = await Promise.all([
    viewerBase(),
    getUiLang(),
    answeredToday(studentId),
    playToday(studentId),
    bestScore(studentId),
  ]);
  const t = minigameText[lang];
  const status = statusFor(answered, play);

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-sky-950">
          {t.title} · {t.gameName}
        </h1>
        <p className="mt-1 text-sm text-gray-500">{t.intro}</p>
      </div>

      {/*
        Always the same element, so the game survives the page re-rendering
        when Start is pressed: by then the server sees today's play as used
        and would otherwise swap the running game for "You've played today".
      */}
      <ElectronCatch lang={lang} ready={status.state === "ready"}>
        {status.state === "locked" && (
          <section className="rounded-2xl border border-sky-100 bg-white p-6 text-center shadow-sm">
            <p className="text-4xl" aria-hidden>
              🔒
            </p>
            <h2 className="mt-2 text-lg font-semibold text-sky-950">{t.lockedTitle}</h2>
            <p className="mt-1 text-sky-900">{t.lockedBody(status.needed)}</p>
            <ProgressBar fraction={status.answered / ANSWERS_TO_UNLOCK} />
            <p className="mt-2 text-sm text-gray-500">{t.progress(status.answered, ANSWERS_TO_UNLOCK)}</p>
            <Link
              href={`${base}/dashboard/sets`}
              className="mt-5 inline-block rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white hover:bg-sky-700"
            >
              {t.practise}
            </Link>
          </section>
        )}

        {status.state === "played" && (
          <section className="rounded-2xl border border-sky-100 bg-white p-6 text-center shadow-sm">
            <p className="text-4xl" aria-hidden>
              🎮
            </p>
            <h2 className="mt-2 text-lg font-semibold text-sky-950">{t.playedTitle}</h2>
            <p className="mt-1 text-xl font-bold text-sky-900">
              {status.score === null ? t.playedNoScore : t.playedScore(status.score)}
            </p>
            <p className="mt-2 text-sm text-gray-500">{t.comeBack}</p>
          </section>
        )}
      </ElectronCatch>

      {best !== null && <p className="px-1 text-sm font-medium text-gray-500">{t.best(best)}</p>}
    </div>
  );
}

function ProgressBar({ fraction }: { fraction: number }) {
  const pct = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
  return (
    <div
      className="mt-4 h-3 overflow-hidden rounded-full bg-sky-100"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500" style={{ width: `${pct}%` }} />
    </div>
  );
}
