import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { themeFor } from "@/components/subject-art";
import { MarkNewSetsSeen } from "@/components/new-sets-badge";
import { PushHelp } from "@/components/push-notices";
import { PressFeedback } from "@/components/press-feedback";
import { PRESSABLE } from "@/lib/pressable";
import { setTitleParts } from "@/lib/set-title";
import { getUiLang } from "@/lib/i18n.server";
import { formatDue } from "@/lib/deadline";
import { setsText } from "@/lib/text/sets";
import { dateLocale } from "@/lib/i18n";
import { newSetsSince } from "@/lib/new-sets";
import { newSetsText } from "@/lib/text/new-sets";
import { viewerBase } from "@/lib/front-door.server";

/** How many sets the page lists; a whole subject can be released at once. */
const SHOWN = 100;

/**
 * The sets released most recently for the student's form and subjects, newest
 * first. Opening this page is what clears the badge. The list does not depend
 * on what they have seen: recording the visit re-renders the page, and a set
 * must not vanish while they are reading it.
 */
function ChapterLine({ title }: { title: string }) {
  const parts = setTitleParts(title);
  if (!parts) return null;
  return (
    <span className="mt-0.5 block truncate text-xs text-gray-500">
      {parts.chapter} · {parts.topic}
    </span>
  );
}

export default async function NewSetsPage() {
  const [session, lang, base] = await Promise.all([auth(), getUiLang(), viewerBase()]);
  const t = newSetsText[lang];
  const userId = session!.user.id;
  // Taken before the sets are read, so one released meanwhile stays new.
  const now = new Date();

  const student = await prisma.user.findUnique({
    where: { id: userId },
    select: { grade: true, subjects: { select: { subject: true } } },
  });
  const newSince = newSetsSince(now);

  const sets = student?.grade
    ? await prisma.questionSet.findMany({
        where: {
          isActive: true,
          isReleased: true,
          releasedAt: { not: null },
          grades: { some: { grade: student.grade } },
          subject: { in: student.subjects.map((s) => s.subject) },
          questions: { some: { isActive: true } },
        },
        orderBy: { releasedAt: "desc" },
        take: SHOWN,
        select: {
          id: true,
          title: true,
          subject: true,
          releasedAt: true,
          dueAt: true,
          // One answered question is enough to know they have started it.
          questions: {
            where: { submissions: { some: { studentId: userId } } },
            take: 1,
            select: { id: true },
          },
          _count: { select: { questions: { where: { isActive: true } } } },
        },
      })
    : [];

  return (
    <div className="mx-auto max-w-2xl">
      <MarkNewSetsSeen shownAt={now.toISOString()} />
      <PushHelp />
      <h1 className="mb-1 text-2xl font-bold text-sky-950">{t.title}</h1>
      <p className="mb-6 text-sm text-gray-500">{t.intro}</p>

      {sets.length === 0 && (
        <p className="rounded-xl border border-sky-100 bg-white p-6 text-center text-gray-500">{t.none}</p>
      )}

      <ul className="flex flex-col gap-2">
        {sets.map((s) => (
          <li key={s.id}>
            <Link
              href={`${base}/dashboard/sets/${s.id}`}
              className={`${PRESSABLE} flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 hover:border-sky-300`}
            >
              <PressFeedback />
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words text-gray-900">
                  {setTitleParts(s.title)?.name ?? s.title}
                </span>
                <ChapterLine title={s.title} />
                <span className="mt-0.5 block text-xs text-gray-500">
                  <span className={`font-semibold ${themeFor(s.subject).text}`}>{s.subject}</span>
                  {` · ${t.questions(s._count.questions)} · `}
                  {t.releasedOn(
                    s.releasedAt!.toLocaleDateString(dateLocale(lang), {
                      day: "numeric",
                      month: "short",
                      timeZone: "Asia/Kuala_Lumpur",
                    })
                  )}
                </span>
                {s.dueAt && (
                  <span className="mt-0.5 block text-xs font-medium text-gray-700">
                    {setsText[lang].due(formatDue(s.dueAt, lang))}
                  </span>
                )}
              </span>
              {s.releasedAt! > newSince && s.questions.length === 0 && (
                <span className="shrink-0 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  {t.newTag}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>

      <Link
        href={`${base}/dashboard/sets`}
        className="mt-6 inline-block text-sm font-medium text-sky-600 hover:text-sky-800 hover:underline"
      >
        {t.allSets} →
      </Link>
    </div>
  );
}
