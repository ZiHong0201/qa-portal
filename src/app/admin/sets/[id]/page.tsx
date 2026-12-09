import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { canEditSubject, currentEditableSubjects } from "@/lib/permissions";
import { deleteQuestion, toggleQuestionActive } from "@/lib/actions/questions";
import { toggleQuestionSetReleased } from "@/lib/actions/questionSets";
import { ExplanationEditor } from "./explanation-editor";
import { SubmitButton } from "@/components/submit-button";
import { ChoiceText, QuestionText } from "@/components/question-text";

export default async function AdminSetDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ imported?: string }>;
}) {
  const { id } = await params;
  const { imported } = await searchParams;
  const [set, editable] = await Promise.all([
    prisma.questionSet.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { createdAt: "asc" },
          include: {
            _count: { select: { submissions: true } },
            choices: { orderBy: { order: "asc" } },
          },
        },
        grades: true,
      },
    }),
    currentEditableSubjects(),
  ]);
  if (!set) notFound();
  const canEdit = canEditSubject(editable, set.subject);

  const totalMarks = set.questions.reduce((sum, q) => sum + q.points, 0);

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <div>
          <Link href="/admin/sets" className="text-sm text-blue-600 hover:underline">
            &larr; All sets
          </Link>
          <h1 className="mt-1 text-2xl font-bold">{set.title}</h1>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <form action={toggleQuestionSetReleased.bind(null, set.id, !set.isReleased)}>
              <SubmitButton
                pendingText="..."
                className={
                  set.isReleased
                    ? "rounded-md border border-gray-300 px-4 py-2 hover:bg-gray-50"
                    : "rounded-md bg-amber-500 px-4 py-2 text-white hover:bg-amber-600"
                }
              >
                {set.isReleased ? "Unrelease" : "Release to students"}
              </SubmitButton>
            </form>
            <Link
              href={`/admin/sets/${set.id}/edit`}
              className="rounded-md border border-gray-300 px-4 py-2 hover:bg-gray-50"
            >
              Edit set
            </Link>
            <Link
              href={`/admin/sets/${set.id}/import`}
              className="rounded-md border border-gray-300 px-4 py-2 hover:bg-gray-50"
            >
              Import from exam paper
            </Link>
            <Link
              href={`/admin/sets/${set.id}/questions/new`}
              className="rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700"
            >
              + Add question
            </Link>
          </div>
        )}
      </div>
      {!canEdit && (
        <p className="mb-2 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-600">
          Read-only: {set.subject} is not one of your subjects. Ask the admin if you need to change
          this set.
        </p>
      )}
      {!set.isReleased && (
        <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Not released: students see this set locked and cannot answer it until you release it.
        </p>
      )}
      {set.description && <p className="mb-2 text-gray-600">{set.description}</p>}
      <p className="mb-2 text-sm text-gray-500">
        {set.grades.map((g) => g.grade).join(", ") || "No grades"} · {set.subject} ·{" "}
        {set.questions.length} question
        {set.questions.length === 1 ? "" : "s"} · {totalMarks} marks total
      </p>
      {set.simulationUrl && (
        <p className="mb-2 text-sm text-gray-500">
          Simulation:{" "}
          <a
            href={set.simulationUrl}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:underline"
          >
            {set.simulationUrl}
          </a>
        </p>
      )}
      {imported && (
        <p className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          Imported {imported} question{imported === "1" ? "" : "s"} as inactive drafts — review
          each one (especially the marked correct answer) before activating it.
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {set.questions.map((q, i) => (
          <li key={q.id} className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex gap-3">
                {q.diagramUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={q.diagramUrl}
                    alt=""
                    className="h-16 w-auto max-w-32 shrink-0 rounded-md border border-gray-200 object-contain"
                  />
                )}
                <div>
                  <p className="text-xs font-medium text-gray-400">Question {i + 1}</p>
                  <QuestionText text={q.body} className="font-medium" tableClassName="text-sm" />
                  <p className="text-sm text-gray-500">
                    {q.points} marks · {q._count.submissions} submission
                    {q._count.submissions === 1 ? "" : "s"}
                  </p>
                  {q.type === "FREE_RESPONSE" ? (
                    <p className="mb-2 text-sm text-gray-500">
                      Subjective · written answer, marked under Review
                    </p>
                  ) : (
                    <div className="mb-2 text-sm text-gray-500">
                      Correct: <ChoiceText text={q.choices.find((c) => c.isCorrect)?.text ?? "—"} />
                    </div>
                  )}
                  {q.explanation && (
                    <p className="mb-1 text-sm text-gray-600">{q.explanation}</p>
                  )}
                  {canEdit && (
                    <ExplanationEditor questionId={q.id} initialExplanation={q.explanation} />
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-sm">
                <span
                  className={`rounded-full px-2 py-1 text-xs font-medium ${
                    q.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {q.isActive ? "Active" : "Inactive"}
                </span>
                {canEdit && (
                  <>
                    <Link
                      href={`/admin/sets/${set.id}/questions/${q.id}/edit`}
                      className="text-blue-600 hover:underline"
                    >
                      Edit
                    </Link>
                    <form action={toggleQuestionActive.bind(null, q.id, !q.isActive)}>
                      <SubmitButton pendingText="..." className="text-blue-600 hover:underline">
                        {q.isActive ? "Deactivate" : "Activate"}
                      </SubmitButton>
                    </form>
                  </>
                )}
                {canEdit && q._count.submissions === 0 && (
                  <form action={deleteQuestion.bind(null, q.id)}>
                    <SubmitButton pendingText="Deleting…" className="text-red-600 hover:underline">
                      Delete
                    </SubmitButton>
                  </form>
                )}
              </div>
            </div>
          </li>
        ))}
        {set.questions.length === 0 && (
          <p className="text-gray-500">No questions in this set yet.</p>
        )}
      </ul>
    </div>
  );
}
