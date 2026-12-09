import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { canEditSubject, currentEditableSubjects } from "@/lib/permissions";
import { setAnswersReleased, setPaperReleased } from "@/lib/actions/papers";
import { byYearThenTitle, formatBytes, paperByline, paperFileHref } from "@/lib/papers";
import { SubmitButton } from "@/components/submit-button";
import { SubjectAccessNote } from "../sets/subject-access-note";
import { DeletePaperButton } from "./delete-paper-button";

export default async function AdminPapersPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; grade?: string }>;
}) {
  const { subject: subjectFilter, grade: gradeFilter } = await searchParams;
  const [papers, editable] = await Promise.all([
    prisma.pastPaper.findMany({ include: { grades: true } }),
    currentEditableSubjects(),
  ]);

  const subjects = Array.from(new Set(papers.map((p) => p.subject))).sort();
  // A stale ?subject= shows the first subject rather than an empty page.
  const active =
    subjectFilter && subjects.includes(subjectFilter) ? subjectFilter : (subjects[0] ?? null);
  const inSubject = papers.filter((p) => p.subject === active);
  const gradesHere = Array.from(new Set(inSubject.flatMap((p) => p.grades.map((g) => g.grade)))).sort();
  const activeGrade = gradeFilter && gradesHere.includes(gradeFilter) ? gradeFilter : null;
  const shown = inSubject
    .filter((p) => !activeGrade || p.grades.some((g) => g.grade === activeGrade))
    .sort(byYearThenTitle);
  const years = Array.from(new Set(shown.map((p) => p.year)));
  const canEdit = active !== null && canEditSubject(editable, active);
  const subjectHref = (name: string, grade?: string | null) =>
    `/admin/papers?subject=${encodeURIComponent(name)}${grade ? `&grade=${encodeURIComponent(grade)}` : ""}`;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Library</h1>
        {(editable === null || editable.length > 0) && (
          <div className="flex items-center gap-2">
            <Link
              href="/admin/papers/bulk"
              className="rounded-md border border-sky-300 px-4 py-2 text-sky-700 hover:bg-sky-50"
            >
              Bulk upload
            </Link>
            <Link href="/admin/papers/new" className="rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700">
              + New paper
            </Link>
          </div>
        )}
      </div>
      <SubjectAccessNote editable={editable} />
      <p className="mb-4 max-w-2xl text-sm text-gray-600">
        Past-year papers as PDFs. Students see a paper only after you release it, and only if it is
        tagged with their form and subject. Answer schemes have their own release switch.
      </p>

      {papers.length === 0 ? (
        <p className="text-gray-500">No papers yet.</p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            {subjects.map((name) => (
              <Link
                key={name}
                href={subjectHref(name)}
                className={`rounded-full border px-3 py-1 text-sm font-medium ${
                  name === active
                    ? "border-sky-300 bg-sky-100 text-sky-800"
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {name} ({papers.filter((p) => p.subject === name).length})
              </Link>
            ))}
          </div>
          {active && gradesHere.length > 1 && (
            <div className="mb-6 flex flex-wrap gap-2">
              <Link
                href={subjectHref(active)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  activeGrade ? "border-gray-200 bg-white text-gray-600 hover:bg-gray-50" : "border-gray-400 bg-gray-100 text-gray-800"
                }`}
              >
                All forms
              </Link>
              {gradesHere.map((g) => (
                <Link
                  key={g}
                  href={subjectHref(active, g)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    activeGrade === g ? "border-gray-400 bg-gray-100 text-gray-800" : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {g}
                </Link>
              ))}
            </div>
          )}
          {!canEdit && (
            <p className="mb-4 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-600">
              Read-only: {active} is not one of your subjects.
            </p>
          )}

          <div className="flex flex-col gap-6">
            {years.map((year) => (
              <section key={year}>
                <h2 className="mb-2 font-semibold text-gray-700">{year}</h2>
                <ul className="flex flex-col gap-2">
                  {shown
                    .filter((p) => p.year === year)
                    .map((p) => (
                      <li
                        key={p.id}
                        className="flex flex-col gap-2 rounded-lg border border-gray-200 bg-white p-3 sm:flex-row sm:items-center"
                      >
                        <span className="hidden h-12 w-10 shrink-0 items-center justify-center rounded border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 sm:flex">
                          PDF
                        </span>
                        <div className="min-w-0 flex-1">
                          <a
                            href={paperFileHref(p.id, "paper")}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium hover:underline"
                          >
                            {p.title}
                          </a>
                          <p className="text-sm text-gray-500">
                            {paperByline(p)} · {p.grades.map((g) => g.grade).sort().join(", ") || "No forms"} ·{" "}
                            {formatBytes(p.fileSize)}
                            {p.answersUrl && (
                              <>
                                {" · "}
                                <a
                                  href={paperFileHref(p.id, "answers")}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-sky-700 hover:underline"
                                >
                                  Answer scheme
                                </a>
                              </>
                            )}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                            <span
                              className={`rounded-full px-2 py-0.5 font-medium ${
                                p.released ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                              }`}
                            >
                              {p.released ? "Released to students" : "Hidden from students"}
                            </span>
                            {p.answersUrl && (
                              <span
                                className={`rounded-full px-2 py-0.5 font-medium ${
                                  p.answersReleased ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                                }`}
                              >
                                {p.answersReleased ? "Answers released" : "Answers hidden"}
                              </span>
                            )}
                          </div>
                        </div>
                        {canEdit && (
                          <div className="flex shrink-0 flex-wrap items-center gap-3 text-sm">
                            <form action={setPaperReleased.bind(null, p.id, !p.released)}>
                              <SubmitButton pendingText="…" className="text-blue-600 hover:underline">
                                {p.released ? "Hide paper" : "Release paper"}
                              </SubmitButton>
                            </form>
                            {p.answersUrl && (
                              <form action={setAnswersReleased.bind(null, p.id, !p.answersReleased)}>
                                <SubmitButton pendingText="…" className="text-blue-600 hover:underline">
                                  {p.answersReleased ? "Hide answers" : "Release answers"}
                                </SubmitButton>
                              </form>
                            )}
                            <Link href={`/admin/papers/${p.id}/edit`} className="text-blue-600 hover:underline">
                              Edit
                            </Link>
                            <DeletePaperButton paperId={p.id} title={p.title} />
                          </div>
                        )}
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
