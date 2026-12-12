import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getCheckInState } from "@/lib/check-in.server";
import { getRankedStudents } from "@/lib/leaderboard";
import { getStudentNav } from "@/lib/points";
import { CheckInCard } from "@/components/check-in-card";
import { ClassQuestCard } from "@/components/class-quest-card";
import { getStudentQuests } from "@/lib/class-quests.server";
import { SubjectArt, themeFor } from "@/components/subject-art";
import { CelebratingPet } from "@/components/pet-decor";
import { getUiLang } from "@/lib/i18n.server";
import { dateLocale } from "@/lib/i18n";
import { homeText } from "@/lib/text/home";
import { viewerBase } from "@/lib/front-door.server";
import { PhoneHomeLauncher } from "@/components/phone-home-launcher";
import { studentNavGroups } from "@/lib/student-nav";
import { shellText } from "@/lib/text/shell";

type SubjectSummary = {
  subject: string;
  setCount: number;
  questions: number;
  answered: number;
  setsComplete: number;
};

export default async function DashboardPage() {
  const [session, lang, base] = await Promise.all([auth(), getUiLang(), viewerBase()]);
  const t = homeText[lang];
  const userId = session!.user.id;
  const firstName = session!.user.name?.split(" ")[0] ?? t.fallbackName;

  const [student, nav] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { grade: true, subjects: { select: { subject: true } } },
    }),
    // Already fetched by the layout this request, so the switch costs nothing.
    getStudentNav(userId),
  ]);
  // On a phone the home page opens with the points wallet and every page as
  // a tile; the bar's menus do that job on a computer.
  const launcher = (
    <PhoneHomeLauncher
      lang={lang}
      base={base}
      balance={nav.balance.balance}
      streak={nav.checkInStreak}
      groups={studentNavGroups(shellText[lang], base, nav)}
    />
  );
  const banner = nav.feedbackEnabled && <FeedbackBanner text={t.feedbackBanner} base={base} />;
  const subjectNames = (student?.subjects.map((s) => s.subject) ?? []).sort();

  if (!student?.grade || subjectNames.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {launcher}
        {banner}
        <div className="rounded-2xl border border-sky-100 bg-white p-8 text-center">
          <h1 className="mb-2 text-2xl font-bold text-sky-950">{t.welcome(firstName)}</h1>
          <p className="text-gray-500">{t.notSetUp}</p>
        </div>
      </div>
    );
  }

  const [sets, checkIn, ranked, quests] = await Promise.all([
    prisma.questionSet.findMany({
      where: {
        isActive: true,
        // Locked sets wait on the sets page; home only counts and suggests
        // what can be worked on now.
        isReleased: true,
        grades: { some: { grade: student.grade } },
        subject: { in: subjectNames },
      },
      orderBy: [{ position: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        subject: true,
        questions: {
          where: { isActive: true },
          select: {
            points: true,
            submissions: { where: { studentId: userId }, select: { pointsAwarded: true } },
          },
        },
      },
    }),
    getCheckInState(userId),
    getRankedStudents(),
    getStudentQuests(userId),
  ]);

  const setProgress = sets.map((set) => {
    const total = set.questions.length;
    const answered = set.questions.filter((q) => q.submissions.length > 0).length;
    return { ...set, total, answered, complete: total > 0 && answered === total };
  });

  // Prefer the set they're partway through; otherwise the first untouched one
  // in the order teachers arranged.
  const inProgress = setProgress.filter((s) => s.answered > 0 && !s.complete);
  const nextUp =
    inProgress.sort((a, b) => b.answered / b.total - a.answered / a.total)[0] ??
    setProgress.find((s) => s.answered === 0 && s.total > 0) ??
    null;

  const bySubject = new Map<string, SubjectSummary>();
  for (const name of subjectNames) {
    bySubject.set(name, { subject: name, setCount: 0, questions: 0, answered: 0, setsComplete: 0 });
  }
  for (const set of setProgress) {
    const row = bySubject.get(set.subject);
    if (!row) continue;
    row.setCount += 1;
    row.questions += set.total;
    row.answered += set.answered;
    if (set.complete) row.setsComplete += 1;
  }

  const marksEarned = setProgress.reduce(
    (sum, s) => sum + s.questions.reduce((n, q) => n + (q.submissions[0]?.pointsAwarded ?? 0), 0),
    0
  );
  const setsComplete = setProgress.filter((s) => s.complete).length;
  const me = ranked.find((s) => s.id === userId);

  return (
    <div className="flex flex-col gap-6">
      {launcher}
      {banner}

      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-indigo-50 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-sky-500 uppercase">
              {student.grade} · {subjectNames.join(" · ")}
            </p>
            <h1 className="mt-1 text-3xl font-bold text-sky-950">{t.welcomeBack(firstName)}</h1>
            <p className="mt-1 text-sm text-gray-600">
              {nextUp
                ? nextUp.answered > 0
                  ? t.pickUp(nextUp.title, nextUp.total - nextUp.answered)
                  : t.nextReady
                : t.allDone}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                href={nextUp ? `${base}/dashboard/sets/${nextUp.id}` : `${base}/dashboard/sets`}
                className="rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98]"
              >
                {nextUp && nextUp.answered > 0 ? t.continueJourney : t.startJourney}
              </Link>
              <Link
                href={`${base}/dashboard/sets`}
                className="rounded-xl border border-sky-200 bg-white px-4 py-2.5 font-medium text-sky-700 hover:bg-sky-50"
              >
                {t.allSets}
              </Link>
            </div>
          </div>

          {/* Wrapper carries the responsive visibility: CelebratingPet sets its
              own display class, which would otherwise win over ours. */}
          <div className="hidden shrink-0 sm:block">
            <CelebratingPet size="h-24 w-24" sparkleSize="text-lg" />
          </div>
        </div>
      </section>

      <CheckInCard state={checkIn} />

      <ClassQuestCard quests={quests} />

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t.marksEarned} value={marksEarned.toLocaleString(dateLocale(lang))} />
        <Stat label={t.setsFinished} value={`${setsComplete} / ${setProgress.length}`} />
        <Stat
          label={t.scoreboard}
          value={me ? `#${me.rank}` : "—"}
          href={`${base}/dashboard/leaderboard`}
        />
        <Stat label={t.checkInStreak} value={t.days(checkIn.currentStreak)} />
      </section>

      {/* Subject tiles */}
      <section>
        <h2 className="mb-1 text-lg font-bold text-sky-950">{t.choosePath}</h2>
        <p className="mb-4 text-sm text-gray-500">{t.choosePathHelp}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjectNames.map((name) => {
            const summary = bySubject.get(name)!;
            const theme = themeFor(name);
            const pct = summary.questions > 0 ? (summary.answered / summary.questions) * 100 : 0;
            return (
              <Link
                key={name}
                href={`${base}/dashboard/sets?subject=${encodeURIComponent(name)}`}
                className={`subject-tile group block overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg focus-visible:-translate-y-1 focus-visible:shadow-lg ${theme.ring}`}
              >
                <div className={`h-28 ${theme.band} p-2`}>
                  <SubjectArt subject={name} />
                </div>
                <div className="p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className={`font-bold ${theme.text}`}>{name}</p>
                    <p className="text-xs text-gray-500">{t.setCount(summary.setCount)}</p>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full ${theme.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    {summary.questions === 0
                      ? t.noQuestions
                      : t.subjectProgress(summary.answered, summary.questions, summary.setsComplete)}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Quick links */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href={`${base}/dashboard/leaderboard`}
          className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 transition-colors hover:bg-amber-100"
        >
          <span className="text-2xl">🏆</span>
          <span>
            <span className="block font-semibold text-amber-900">{t.scoreboard}</span>
            <span className="block text-xs text-amber-700">{t.scoreboardBlurb}</span>
          </span>
        </Link>
        <Link
          href={`${base}/dashboard/catalogue`}
          className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 transition-colors hover:bg-rose-100"
        >
          <span className="text-2xl">🎁</span>
          <span>
            <span className="block font-semibold text-rose-900">{t.giftExchange}</span>
            <span className="block text-xs text-rose-700">{t.giftExchangeBlurb}</span>
          </span>
        </Link>
      </section>
    </div>
  );
}

/** The way in to /dashboard/feedback, first thing on the home page. */
function FeedbackBanner({ text, base }: { text: string; base: string }) {
  return (
    <Link
      href={`${base}/dashboard/feedback`}
      className="flex items-center gap-3 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 transition-colors hover:bg-violet-100"
    >
      <span className="text-2xl">💬</span>
      <span className="min-w-0 flex-1 font-semibold text-violet-900">{text}</span>
      <span className="shrink-0 text-violet-700" aria-hidden="true">
        →
      </span>
    </Link>
  );
}

function Stat({ label, value, href }: { label: string; value: string; href?: string }) {
  const inner = (
    <>
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="mt-0.5 text-xl font-bold text-sky-900">{value}</p>
    </>
  );
  const className = "rounded-2xl border border-gray-200 bg-white p-4";
  return href ? (
    <Link href={href} className={`${className} transition-colors hover:bg-sky-50`}>
      {inner}
    </Link>
  ) : (
    <div className={className}>{inner}</div>
  );
}
