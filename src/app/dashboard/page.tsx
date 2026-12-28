import Link from "next/link";
import { getLook } from "@/lib/seasons.server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getCheckInState } from "@/lib/check-in.server";
import { getRankedStudents } from "@/lib/leaderboard";
import { getStudentNav, type PetReminder } from "@/lib/points";
import { CheckInCard, PhoneGreeting } from "@/components/check-in-card";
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
import { getLiveAnnouncements, type LiveAnnouncement } from "@/lib/announcements.server";
import { getStudentTimetable } from "@/lib/timetable.server";
import { formatTime, upcomingOrder, WEEKDAYS_SHORT, type TimetableSlot } from "@/lib/timetable";
import type { UiLang } from "@/lib/i18n";
import { markedText } from "@/lib/text/marked";
import { newSetsText } from "@/lib/text/new-sets";
import { inChapterOrder } from "@/lib/set-order";
import { feedbackTextFor } from "@/lib/text/feedback";
import { brandForCentreId } from "@/lib/brand.server";
import { PetArt } from "@/components/pet-art";
import { petText } from "@/lib/text/pet";
import { DEFAULT_LOOK } from "@/lib/study-pet";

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

  const [student, nav, look] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { grade: true, subjects: { select: { subject: true } } },
    }),
    // Already fetched by the layout this request, so the switch costs nothing.
    getStudentNav(userId),
    getLook(),
  ]);
  // On a phone the home page opens with the points wallet and every page as
  // a tile; the bar's menus do that job on a computer.
  const launcher = (
    <PhoneHomeLauncher
      lang={lang}
      base={base}
      balance={nav.balance.balance}
      groups={studentNavGroups(shellText[lang], base, nav)}
      christmas={look.key === "christmas"}
    />
  );
  // A reply from the teacher takes the banner's place, and shows even while
  // the form is closed: it is about something the student already sent.
  const replies = feedbackTextFor(lang, (await brandForCentreId(nav.centreId)).key);
  const banner =
    nav.newReplies > 0 ? (
      <FeedbackBanner
        text={replies.newReplies(nav.newReplies)}
        action={replies.seeReply}
        count={nav.newReplies}
        base={base}
      />
    ) : (
      nav.feedbackEnabled && <FeedbackBanner text={t.feedbackBanner} base={base} />
    );
  // Above everything, the wallet included: the one thing on this page that
  // is about work the student already handed in.
  const marked = nav.newMarks > 0 && <MarkedBanner count={nav.newMarks} base={base} lang={lang} />;
  const newSets = nav.newSets > 0 && <NewSetsBanner count={nav.newSets} base={base} lang={lang} />;
  const petNews = nav.petNews && <PetBanner news={nav.petNews} base={base} />;
  const subjectNames = (student?.subjects.map((s) => s.subject) ?? []).sort();

  if (!student?.grade || subjectNames.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {marked}
        {petNews}
        {launcher}
        {banner}
        <div className="rounded-2xl border border-sky-100 bg-white p-8 text-center">
          <h1 className="mb-2 text-2xl font-bold text-sky-950">{t.welcome(firstName)}</h1>
          <p className="text-gray-500">{t.notSetUp}</p>
        </div>
      </div>
    );
  }

  const [sets, checkIn, ranked, quests, notices, timetable] = await Promise.all([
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
    // The same cached list as the ticker above the bar.
    getLiveAnnouncements({ centreId: nav.centreId ?? null }),
    getStudentTimetable({ centreId: nav.centreId ?? null, grade: student.grade, subjects: subjectNames }),
  ]);

  const setProgress = inChapterOrder(sets, () => student.grade).map((set) => {
    const total = set.questions.length;
    const answered = set.questions.filter((q) => q.submissions.length > 0).length;
    return { ...set, total, answered, complete: total > 0 && answered === total };
  });

  // Prefer the set they're partway through; otherwise the first untouched one
  // in chapter order.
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
    0,
  );
  const setsComplete = setProgress.filter((s) => s.complete).length;
  const me = ranked.find((s) => s.id === userId);

  const stats = (
    <StatsPanel
      title={t.yourStats}
      items={[
        { label: t.marksEarned, value: marksEarned.toLocaleString(dateLocale(lang)) },
        { label: t.setsFinished, value: `${setsComplete} / ${setProgress.length}` },
        { label: t.scoreboard, value: me ? `#${me.rank}` : "—", href: `${base}/dashboard/leaderboard` },
        { label: t.checkInStreak, value: t.days(checkIn.currentStreak) },
      ]}
    />
  );

  const continueHref = nextUp ? `${base}/dashboard/sets/${nextUp.id}` : `${base}/dashboard/sets`;
  const continueLabel = nextUp && nextUp.answered > 0 ? t.continueJourney : t.startJourney;

  return (
    <div className="flex flex-col gap-6">
      {/* Phone: the greeting and the check-in, first thing on the page. The
        full hero and check-in card below are for wider screens. */}
      <PhoneGreeting state={checkIn} greeting={t.welcomeBack(firstName)} />

      {marked}
      {newSets}
      {petNews}
      {launcher}

      {/* On a computer: learning down the main column, and a rail beside it
        with what the centre has to say - notices and the week's classes -
        and the student's numbers. Wider than the other pages (the rail needs
        the room), so it reaches out past the usual column on a wide screen.
        On a phone the rail's notices and classes come first, side by side
        under the app tiles, and the numbers sit further down. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] xl:-mx-16 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <aside className="grid grid-cols-2 gap-3 md:flex md:flex-col md:gap-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start">
          <div data-tour="notices" className="min-w-0">
            <NoticesCard notices={notices} title={t.notices} empty={t.noNotices} />
          </div>
          <div data-tour="classes" className="min-w-0">
            <ClassesCard
              slots={timetable}
              lang={lang}
              title={t.classes}
              shortTitle={t.classesShort}
              empty={t.noClasses}
              shortEmpty={t.noClassesShort}
              todayLabel={t.today}
            />
          </div>
          <div className="hidden lg:block">{stats}</div>
        </aside>

        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
          {banner}

          {/* Hero */}
          <section className="relative hidden overflow-hidden rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-indigo-50 p-6 md:block">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-3xl font-bold text-sky-950">{t.welcomeBack(firstName)}</h1>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href={continueHref}
                    data-tour="continue"
                    className="rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98]"
                  >
                    {continueLabel}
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

          <div data-tour="check-in" className="hidden md:block">
            <CheckInCard state={checkIn} />
          </div>

          <ClassQuestCard quests={quests} />

          <div className="lg:hidden">{stats}</div>

          {/* Subject tiles */}
          <section data-tour="subjects">
            <h2 className="mb-1 text-lg font-bold text-sky-950">{t.choosePath}</h2>
            <p className="mb-4 text-sm text-gray-500">{t.choosePathHelp}</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                        <div className={`h-full rounded-full ${theme.bar}`} style={{ width: `${pct}%` }} />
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
        </div>
      </div>
    </div>
  );
}

/** The way in to /dashboard/feedback, first thing on the home page. */
/** "Your teacher has marked N of your answers", leading to the marks. */
function MarkedBanner({ count, base, lang }: { count: number; base: string; lang: UiLang }) {
  const t = markedText[lang];
  return (
    <Link
      href={`${base}/dashboard/marked`}
      className="flex items-center gap-3 rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-3 shadow-sm transition-colors hover:bg-red-100"
    >
      <span className="relative text-2xl" aria-hidden>
        📝
        <span className="absolute -top-1 -right-2 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] leading-5 font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-red-900">{t.bannerTitle(count)}</span>
        <span className="block text-sm text-red-700">{t.bannerAction}</span>
      </span>
      <span className="shrink-0 text-red-700" aria-hidden="true">
        →
      </span>
    </Link>
  );
}

/** "Your teacher has released N new sets", leading to the list of them. */
function NewSetsBanner({ count, base, lang }: { count: number; base: string; lang: UiLang }) {
  const t = newSetsText[lang];
  return (
    <Link
      href={`${base}/dashboard/sets/new`}
      className="flex items-center gap-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 shadow-sm transition-colors hover:bg-emerald-100"
    >
      <span className="relative text-2xl" aria-hidden>
        📚
        <span className="absolute -top-1 -right-2 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] leading-5 font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-emerald-900">{t.bannerTitle(count)}</span>
        <span className="block text-sm text-emerald-800">{t.bannerAction}</span>
      </span>
      <span className="shrink-0 text-emerald-800" aria-hidden="true">
        →
      </span>
    </Link>
  );
}

/** The way in to the Feedback page; with `count`, the teacher's new replies. */
function FeedbackBanner({ text, base, action, count = 0 }: { text: string; base: string; action?: string; count?: number }) {
  return (
    <Link
      href={`${base}/dashboard/feedback`}
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition-colors ${
        count > 0
          ? "border-2 border-violet-300 bg-violet-50 shadow-sm hover:bg-violet-100"
          : "border-violet-200 bg-violet-50 hover:bg-violet-100"
      }`}
    >
      <span className="relative text-2xl" aria-hidden>
        💬
        {count > 0 && (
          <span className="absolute -top-1 -right-2 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] leading-5 font-bold text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-violet-900">{text}</span>
        {action && <span className="block text-sm text-violet-700">{action}</span>}
      </span>
      <span className="shrink-0 text-violet-700" aria-hidden="true">
        →
      </span>
    </Link>
  );
}

/** An egg ready to hatch, or a pet ready to evolve or hungry: gone once they have seen to it. */
function PetBanner({ news: { kind, look }, base }: { news: PetReminder; base: string }) {
  const { title, action } = petText.news[kind];
  return (
    <Link
      href={`${base}/dashboard/pet`}
      className="flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3 shadow-sm transition-colors hover:bg-amber-100"
    >
      <PetArt
        look={look ?? { ...DEFAULT_LOOK, stage: "egg" }}
        warmth={1}
        className="h-12 w-12 shrink-0"
      />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-amber-900">{title}</span>
        <span className="block text-sm text-amber-800">{action}</span>
      </span>
      <span className="shrink-0 text-amber-800" aria-hidden="true">
        →
      </span>
    </Link>
  );
}

type StatItem = { label: string; value: string; href?: string };

/** The student's numbers: four small figures, two by two. */
function StatsPanel({ title, items }: { title: string; items: StatItem[] }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4">
      <h2 className="mb-3 text-sm font-bold text-sky-950">{title}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
        {items.map((item) => {
          const inner = (
            <>
              <p className="text-xs font-medium text-gray-500">{item.label}</p>
              <p className="mt-0.5 text-lg font-bold text-sky-900">{item.value}</p>
            </>
          );
          const className = "rounded-xl bg-gray-50 px-3 py-2.5";
          return item.href ? (
            <Link key={item.label} href={item.href} className={`${className} transition-colors hover:bg-sky-50`}>
              {inner}
            </Link>
          ) : (
            <div key={item.label} className={className}>
              {inner}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function RailCard({ icon, title, children }: { icon: React.ReactNode; title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="h-full rounded-2xl border border-gray-200 bg-white p-3 md:p-4">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-sky-950 md:mb-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

const iconProps = {
  viewBox: "0 0 24 24",
  width: 16,
  height: 16,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/**
 * The live notices for the student's centre - the same ones the ticker runs,
 * here where they can be read at leisure. On a phone, only when there is one.
 */
function NoticesCard({ notices, title, empty }: { notices: LiveAnnouncement[]; title: string; empty: string }) {
  return (
    <div className={notices.length === 0 ? "h-full md:hidden lg:block" : "h-full"}>
      <RailCard
        title={title}
        icon={
          <svg {...iconProps}>
            <path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1Z" />
            <path d="M17 9a4 4 0 0 1 0 6" />
          </svg>
        }
      >
        {notices.length === 0 ? (
          <p className="text-sm text-gray-500">{empty}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {notices.map((n) => (
              <li key={n.id} className="rounded-xl bg-amber-50 px-3 py-2 text-sm leading-snug text-amber-900">
                {n.message}
              </li>
            ))}
          </ul>
        )}
      </RailCard>
    </div>
  );
}

/**
 * The student's weekly classes, in the order they come up next, with the
 * ones still to come today marked. On a phone, only once there are some.
 */
function ClassesCard({
  slots,
  lang,
  title,
  shortTitle,
  empty,
  shortEmpty,
  todayLabel,
}: {
  slots: TimetableSlot[];
  lang: UiLang;
  title: string;
  shortTitle: string;
  empty: string;
  shortEmpty: string;
  todayLabel: string;
}) {
  const ordered = upcomingOrder(slots);
  return (
    <div className={slots.length === 0 ? "h-full md:hidden lg:block" : "h-full"}>
      <RailCard
        title={
          <>
            <span className="md:hidden">{shortTitle}</span>
            <span className="hidden md:inline">{title}</span>
          </>
        }
        icon={
          <svg {...iconProps}>
            <rect x="4" y="5" width="16" height="15" rx="2" />
            <path d="M4 10h16M9 3v4M15 3v4" />
          </svg>
        }
      >
        {ordered.length === 0 ? (
          <p className="text-sm text-gray-500">
            <span className="md:hidden">{shortEmpty}</span>
            <span className="hidden md:inline">{empty}</span>
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-100">
            {ordered.map((slot) => (
              <li key={slot.id} className="flex flex-col items-start gap-1 py-2 first:pt-0 last:pb-0 md:flex-row md:gap-3">
                <span
                  className={`w-11 shrink-0 rounded-lg py-1 text-center text-xs font-bold ${
                    slot.today ? "bg-sky-600 text-white" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {slot.today ? todayLabel : WEEKDAYS_SHORT[lang][slot.weekday]}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-gray-900">{slot.subject}</span>
                  <span className="block text-xs text-gray-500">
                    {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                    {[slot.teacher, slot.place].filter(Boolean).map((x) => ` · ${x}`)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </RailCard>
    </div>
  );
}
