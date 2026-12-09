import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { themeFor } from "@/components/subject-art";
import { getUiLang } from "@/lib/i18n.server";
import { byYearThenTitle, paperByline, paperFileHref } from "@/lib/papers";
import { studentPaperScope } from "@/lib/papers.server";
import { papersText } from "@/lib/text/papers";
import { viewerBase } from "@/lib/front-door.server";

export default async function StudentPapersPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const { subject: subjectFilter } = await searchParams;
  const session = await auth();
  const base = await viewerBase();
  const t = papersText[await getUiLang()];

  const scope = await studentPaperScope(session!.user.id);
  if (!scope) {
    return (
      <div>
        <h1 className="mb-6 text-2xl font-bold">{t.papers}</h1>
        <p className="text-gray-500">{t.notSetUp}</p>
      </div>
    );
  }

  // An unknown or unenrolled ?subject= falls back to everything, as on the
  // simulations page.
  const activeSubject =
    subjectFilter && scope.subjects.includes(subjectFilter) ? subjectFilter : null;

  const papers = (
    await prisma.pastPaper.findMany({
      where: { ...scope.where, ...(activeSubject ? { subject: activeSubject } : {}) },
      select: {
        id: true,
        title: true,
        subject: true,
        year: true,
        source: true,
        paper: true,
        notes: true,
        answersUrl: true,
        answersReleased: true,
      },
    })
  ).sort(byYearThenTitle);

  const subjectsShown = activeSubject
    ? [activeSubject]
    : scope.subjects.filter((s) => papers.some((p) => p.subject === s));

  return (
    <div>
      <Link
        href={`${base}/dashboard`}
        className="text-sm font-medium text-sky-600 hover:text-sky-800 hover:underline"
      >
        &larr; {t.backHome}
      </Link>
      <h1 className="mt-2 mb-1 text-2xl font-bold text-sky-950">{activeSubject ?? t.papers}</h1>
      <p className="mb-1 text-sm text-gray-500">
        {scope.grade} · {activeSubject ?? t.joinSubjects(scope.subjects)}
      </p>
      <p className="mb-4 text-sm text-gray-600">{t.intro}</p>

      {scope.subjects.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <Link
            href={`${base}/dashboard/papers`}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${
              activeSubject
                ? "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                : "border-sky-300 bg-sky-100 text-sky-800"
            }`}
          >
            {t.all}
          </Link>
          {scope.subjects.map((name) => {
            const theme = themeFor(name);
            return (
              <Link
                key={name}
                href={`${base}/dashboard/papers?subject=${encodeURIComponent(name)}`}
                className={`rounded-full border px-3 py-1 text-sm font-medium ${
                  activeSubject === name
                    ? `border-transparent ${theme.band} ${theme.text}`
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {name}
              </Link>
            );
          })}
        </div>
      )}

      {papers.length === 0 ? (
        <p className="text-gray-500">
          {t.noPapers(scope.grade, activeSubject ?? t.joinSubjects(scope.subjects))}
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {subjectsShown.map((subject) => {
            const theme = themeFor(subject);
            const inSubject = papers.filter((p) => p.subject === subject);
            const years = Array.from(new Set(inSubject.map((p) => p.year)));
            return (
              <section key={subject}>
                {!activeSubject && (
                  <h2 className={`mb-3 text-lg font-bold ${theme.text}`}>
                    {subject}{" "}
                    <span className="text-sm font-normal text-gray-500">
                      · {t.paperCount(inSubject.length)}
                    </span>
                  </h2>
                )}
                <div className="flex flex-col gap-5">
                  {years.map((year) => (
                    <div key={year}>
                      <h3 className="mb-2 font-semibold text-sky-950">{year}</h3>
                      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {inSubject
                          .filter((p) => p.year === year)
                          .map((p) => (
                            <li
                              key={p.id}
                              className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
                            >
                              <div className="flex items-start gap-3">
                                <span
                                  aria-hidden
                                  className={`flex h-12 w-10 shrink-0 items-center justify-center rounded-md text-xs font-bold ${theme.band} ${theme.text}`}
                                >
                                  PDF
                                </span>
                                <div className="min-w-0">
                                  <p className="font-bold text-sky-950">{p.title}</p>
                                  <p className="text-sm text-gray-500">{paperByline(p)}</p>
                                  {p.notes && <p className="mt-1 text-sm text-gray-600">{p.notes}</p>}
                                </div>
                              </div>
                              <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                                <a
                                  href={paperFileHref(p.id, "paper")}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-700"
                                >
                                  {t.openPaper}
                                </a>
                                {p.answersUrl &&
                                  (p.answersReleased ? (
                                    <a
                                      href={paperFileHref(p.id, "answers")}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="rounded-lg border border-sky-200 px-3 py-1.5 text-sm font-semibold text-sky-700 hover:bg-sky-50"
                                    >
                                      {t.answers}
                                    </a>
                                  ) : (
                                    <span className="text-xs text-gray-400">{t.answersSoon}</span>
                                  ))}
                              </div>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
