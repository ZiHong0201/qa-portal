import Link from "next/link";
import { auth } from "@/auth";
import { centreKeptWithin, feedbackWithin, isAdmin, studentsIn, visibleCentreIds } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { unreadFeedbackCount } from "@/lib/feedback.server";
import { getPointsDistributed } from "@/lib/points";

export default async function AdminHome() {
  // Teachers share this page. They see the same teaching figures and lose the
  // cards that link into admin-only sections - a card that bounces you
  // back to the page you clicked it from is worse than no card.
  const session = await auth();
  const admin = isAdmin(session);
  // Everyone's figures are for their own centres - the super admin's, for all.
  const visible = session ? await visibleCentreIds(session) : [];
  const students = studentsIn(visible);
  const shown = centreKeptWithin(visible);

  const now = new Date();
  // Switched on and inside its window - the same test the ticker and pop-ups
  // use, so this count matches what students are actually seeing.
  const liveWindow = {
    isActive: true,
    AND: [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
    ],
  };

  const [
    studentCount,
    setCount,
    questionCount,
    pendingCount,
    catalogueCount,
    liveNoticeCount,
    unreadFeedback,
    points,
  ] = await Promise.all([
    prisma.user.count({ where: students }),
    prisma.questionSet.count(),
    prisma.question.count(),
    prisma.submission.count({ where: { status: "PENDING", student: students } }),
    prisma.catalogueItem.count({ where: shown }),
    Promise.all([
      prisma.announcement.count({ where: { ...liveWindow, ...shown } }),
      prisma.popupAd.count({ where: { ...liveWindow, ...shown } }),
    ]).then(([a, p]) => a + p),
    // Not counted for a teacher, who has no card to show it on.
    admin ? unreadFeedbackCount(feedbackWithin(visible)) : 0,
    // The points economy is the admin's to run, like the gifts it pays for.
    admin ? getPointsDistributed(visible) : null,
  ]);

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Admin overview</h1>
      {/* One row on a wide screen for either role, rather than the admin's
          seventh card wrapping onto a row of its own. */}
      <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${admin ? "lg:grid-cols-7" : "lg:grid-cols-6"}`}>
        <Link href="/admin/students">
          <StatCard label="Students" value={studentCount} />
        </Link>
        <StatCard label="Question sets" value={setCount} />
        <StatCard label="Questions" value={questionCount} />
        <Link href="/admin/review">
          <StatCard
            label="Pending reviews"
            value={pendingCount}
            highlight={pendingCount > 0}
          />
        </Link>
        {admin && (
          <>
            <Link href="/admin/catalogue">
              <StatCard label="Gifts" value={catalogueCount} />
            </Link>
            <Link href="/admin/announcements">
              <StatCard label="Live notices" value={liveNoticeCount} />
            </Link>
            <Link href="/admin/feedback">
              <StatCard label="Unread feedback" value={unreadFeedback} highlight={unreadFeedback > 0} />
            </Link>
          </>
        )}
      </div>
      {points && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Points</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard label="Distributed to students" value={points.given} />
            <StatCard label="Spent" value={points.spent} />
            <StatCard label="Still in balances" value={points.held} />
          </div>
          <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-gray-600 sm:grid-cols-3">
            <PointsLine label="Quiz marks" value={points.quizMarks} />
            <PointsLine label="Quiz bot marks" value={points.botMarks} />
            <PointsLine label="Check-in bonuses" value={points.checkInBonus} />
            <PointsLine label="Adjustments & quests" value={points.adjustments} />
            <PointsLine label="Gift exchanges" value={points.redeemed} />
            <PointsLine label="Recordings watched" value={points.recordings} />
            <PointsLine label="Pet House" value={points.pets} />
          </dl>
        </section>
      )}
      <div className="mt-8 flex flex-wrap gap-2">
        <Link
          href="/admin/sets/new"
          className="rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700"
        >
          + New question set
        </Link>
        <Link
          href="/admin/students/new"
          className="rounded-md border border-gray-300 px-4 py-2 hover:bg-gray-50"
        >
          + New student
        </Link>
        {admin && (
          <Link
            href="/admin/catalogue/new"
            className="rounded-md border border-gray-300 px-4 py-2 hover:bg-gray-50"
          >
            + New gift
          </Link>
        )}
      </div>
    </div>
  );
}

function PointsLine({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-2">
      <dt>{label}</dt>
      <dd className="font-medium text-gray-900">{value.toLocaleString("en-MY")}</dd>
    </div>
  );
}

function StatCard({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`h-full rounded-2xl border p-4 ${
        highlight ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-white"
      }`}
    >
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="mt-0.5 text-2xl font-bold text-sky-900">{value.toLocaleString("en-MY")}</p>
    </div>
  );
}
