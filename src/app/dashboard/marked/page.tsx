import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getUiLang } from "@/lib/i18n.server";
import { dateLocale } from "@/lib/i18n";
import { markedText } from "@/lib/text/marked";
import { viewerBase } from "@/lib/front-door.server";
import { MarkMarksSeen } from "@/components/marked-badge";

/** How many marked answers the page lists: the new ones and the latest before them. */
const SHOWN = 40;

/** The question's own stem, without a passage stacked above it, kept short. */
function stemOf(body: string, limit = 160): string {
  const stem = body.split("──────────").pop()!.trim();
  return stem.length > limit ? `${stem.slice(0, limit).trimEnd()}…` : stem;
}

/**
 * The student's marked written answers, newest first, with the marks and the
 * teacher's comment. The ones marked since the student last looked are
 * flagged New, and opening this page is what clears the badge.
 */
export default async function MarkedAnswersPage() {
  const [session, lang, base] = await Promise.all([auth(), getUiLang(), viewerBase()]);
  const t = markedText[lang];
  const userId = session!.user.id;

  const marked = await prisma.submission.findMany({
    where: { studentId: userId, reviewedAt: { not: null } },
    // New ones first, so a long list never hides them; then by marking date.
    orderBy: [{ markUnseen: "desc" }, { reviewedAt: "desc" }],
    take: SHOWN,
    select: {
      id: true,
      status: true,
      pointsAwarded: true,
      answerText: true,
      teacherComment: true,
      autoMarked: true,
      reviewedAt: true,
      markUnseen: true,
      _count: { select: { photos: true } },
      question: {
        select: {
          body: true,
          partLabel: true,
          points: true,
          questionSet: { select: { id: true, title: true } },
        },
      },
    },
  });
  const newIds = marked.filter((s) => s.markUnseen).map((s) => s.id);

  return (
    <div className="mx-auto max-w-2xl">
      <MarkMarksSeen ids={newIds} />
      <h1 className="mb-1 text-2xl font-bold text-sky-950">{t.title}</h1>
      <p className="mb-6 text-sm text-gray-500">{t.intro}</p>

      {marked.length === 0 && (
        <p className="rounded-xl border border-sky-100 bg-white p-6 text-center text-gray-500">{t.none}</p>
      )}

      <ul className="flex flex-col gap-4">
        {marked.map((s) => {
          const rejected = s.status === "REJECTED";
          return (
            <li
              key={s.id}
              className={`rounded-2xl border bg-white p-4 shadow-sm ${
                s.markUnseen ? "border-red-300 ring-2 ring-red-100" : "border-gray-200"
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 text-sm font-semibold text-sky-900">
                  {s.markUnseen && (
                    <span className="mr-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
                      {t.newTag}
                    </span>
                  )}
                  {s.question.questionSet.title}
                </p>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${
                    rejected ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {rejected ? `${t.wrong} · ` : ""}
                  {t.marks(s.pointsAwarded, s.question.points)}
                </span>
              </div>

              <p className="text-sm text-gray-600">
                {s.question.partLabel && (
                  <span className="font-semibold text-gray-700">{s.question.partLabel} </span>
                )}
                {stemOf(s.question.body)}
              </p>

              {s.answerText && (
                <div className="mt-3 rounded-md bg-gray-50 p-3 text-sm">
                  <p className="mb-0.5 text-xs font-semibold text-gray-500">{t.yourAnswer}</p>
                  <p className="whitespace-pre-wrap text-gray-800">{s.answerText}</p>
                </div>
              )}
              {s._count.photos > 0 && (
                <p className="mt-2 text-xs text-gray-500">{t.photos(s._count.photos)}</p>
              )}

              {s.teacherComment && (
                <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <p className="mb-0.5 text-xs font-semibold text-amber-800">{s.autoMarked ? t.comment : t.teacherComment}</p>
                  <p className="whitespace-pre-wrap">{s.teacherComment}</p>
                </div>
              )}

              {s.autoMarked && <p className="mt-2 text-xs text-gray-500">{t.byAi}</p>}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                <span>
                  {t.markedOn}{" "}
                  {s.reviewedAt!.toLocaleDateString(dateLocale(lang), {
                    day: "numeric",
                    month: "short",
                    timeZone: "Asia/Kuala_Lumpur",
                  })}
                </span>
                <Link
                  href={`${base}/dashboard/sets/${s.question.questionSet.id}`}
                  className="font-medium text-sky-600 hover:text-sky-800 hover:underline"
                >
                  {t.openSet} →
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
