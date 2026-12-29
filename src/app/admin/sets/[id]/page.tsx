import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { canEditSubject, currentEditableSubjects } from "@/lib/permissions";
import { deleteQuestion, toggleQuestionActive } from "@/lib/actions/questions";
import { toggleQuestionSetReleased } from "@/lib/actions/questionSets";
import { deleteStructuredQuestion } from "@/lib/actions/structured";
import { DeadlineForm } from "./deadline-form";
import { formatDue } from "@/lib/deadline";
import { ExplanationEditor } from "./explanation-editor";
import { BetaBadge } from "@/components/beta-badge";
import { paperLabel, parseExamPaper } from "@/lib/exam-paper";
import { SubmitButton } from "@/components/submit-button";
import { setTitleParts } from "@/lib/set-title";
import { ChoiceText, QuestionText } from "@/components/question-text";
import { SIMULATIONS_ON } from "@/lib/simulations";

function ActivePill({ isActive, className }: { isActive: boolean; className: string }) {
  return (
    <span
      className={`rounded-full px-2 py-1 text-xs font-medium ${
        isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
      } ${className}`}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

const ACTION = "flex items-center justify-center rounded-md px-2 py-2.5 md:inline-block md:px-4 md:py-2";
// One question's buttons: a row of their own under it on a phone, beside it
// from md up.
const QUESTION_ACTIONS =
  "flex shrink-0 items-center gap-2 text-sm max-md:w-full max-md:border-t max-md:border-gray-100 max-md:pt-3";
const QUESTION_ACTION = "max-md:block max-md:w-full max-md:rounded-lg max-md:py-2.5 max-md:text-center max-md:font-medium";
const PLAIN_ACTION = `${QUESTION_ACTION} text-blue-600 hover:underline max-md:bg-gray-100 max-md:text-gray-900`;
const RED_ACTION = `${QUESTION_ACTION} text-red-600 hover:underline max-md:bg-red-50`;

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
            stem: true,
          },
        },
        grades: true,
      },
    }),
    currentEditableSubjects(),
  ]);
  if (!set) notFound();
  const canEdit = canEditSubject(editable, set.subject);
  const parts = setTitleParts(set.title);

  const totalMarks = set.questions.reduce((sum, q) => sum + q.points, 0);
  // Whether each structured question's parts have answers, which decides
  // whether the whole question can still be deleted.
  const stemAnswered = new Map<string, boolean>();
  for (const q of set.questions) {
    if (q.stemId) stemAnswered.set(q.stemId, (stemAnswered.get(q.stemId) ?? false) || q._count.submissions > 0);
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin/sets"
            className="inline-block py-1.5 text-sm text-blue-600 hover:underline md:inline md:py-0"
          >
            &larr; All sets
          </Link>
          <h1 className="mt-1 text-xl leading-snug font-bold break-words md:text-2xl md:leading-8">
            {parts ? (
              <>
                {/* The same words in both; a phone sets the start on a line of its own. */}
                <span className="block text-sm font-medium text-sky-700 md:hidden">
                  {parts.course && `${parts.course} · `}
                  {parts.chapter}
                </span>
                <span className="md:hidden">
                  {parts.topic}, {parts.name}
                </span>
                <span className="hidden md:inline">{set.title}</span>
              </>
            ) : (
              set.title
            )}
          </h1>
        </div>
        {/* Two even columns on a phone, the two most used first. */}
        <div
          className={`w-full gap-2 text-center text-sm font-medium md:flex md:w-auto md:flex-wrap md:justify-end md:text-base md:font-normal ${
            canEdit ? "grid grid-cols-2" : "flex"
          }`}
        >
          <Link
            href={`/admin/sets/${set.id}/results`}
            className={`${ACTION} border border-sky-300 text-sky-700 hover:bg-sky-50 ${canEdit ? "order-3 md:order-none" : ""}`}
          >
            Results
          </Link>
          {canEdit && (
          <>
            <form
              action={toggleQuestionSetReleased.bind(null, set.id, !set.isReleased)}
              className="order-1 md:order-none"
            >
              <SubmitButton
                pendingText="..."
                className={`${ACTION} w-full ${
                  set.isReleased
                    ? "border border-gray-300 hover:bg-gray-50"
                    : "bg-amber-500 text-white hover:bg-amber-600"
                }`}
              >
                {set.isReleased ? "Unrelease" : "Release to students"}
              </SubmitButton>
            </form>
            <Link
              href={`/admin/sets/${set.id}/edit`}
              className={`${ACTION} order-4 border border-gray-300 hover:bg-gray-50 md:order-none`}
            >
              Edit set
            </Link>
            <Link
              href={`/admin/sets/${set.id}/import`}
              className={`${ACTION} order-6 border border-gray-300 hover:bg-gray-50 md:order-none`}
            >
              Import <span className="hidden md:inline">from </span>exam paper
            </Link>
            <Link
              href={`/admin/sets/${set.id}/structured/new`}
              className={`${ACTION} order-5 border border-sky-300 text-sky-700 hover:bg-sky-50 md:order-none`}
              aria-label="Add a structured question"
            >
              + Structured <span className="hidden md:inline">question </span>
              <BetaBadge className="ml-1" />
            </Link>
            <Link
              href={`/admin/sets/${set.id}/questions/new`}
              className={`${ACTION} order-2 bg-sky-600 text-white hover:bg-sky-700 md:order-none`}
            >
              + Add question
            </Link>
          </>
          )}
        </div>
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
        {parseExamPaper(set.paper) && <>{paperLabel(parseExamPaper(set.paper)!)} · </>}
        {set.questions.length} question
        {set.questions.length === 1 ? "" : "s"} · {totalMarks} marks total
      </p>
      {canEdit ? (
        <DeadlineForm setId={set.id} dueAt={set.dueAt} />
      ) : (
        set.dueAt && <p className="mb-2 text-sm text-gray-500">Deadline: {formatDue(set.dueAt)}</p>
      )}
      {SIMULATIONS_ON && set.simulationUrl && (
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
          <Fragment key={q.id}>
          {q.stem && q.stemId !== set.questions[i - 1]?.stemId && (
            // The shared top of a structured question, above its first part.
            <li className="-mb-2 rounded-t-lg border border-b-0 border-sky-200 bg-sky-50 p-4">
              <div className="flex items-start justify-between gap-4 max-md:flex-col">
                <div className="flex min-w-0 gap-3 max-md:flex-col">
                  {q.stem.diagramUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={q.stem.diagramUrl}
                      alt=""
                      className="h-24 w-auto max-w-48 shrink-0 rounded-md border border-sky-200 bg-white object-contain max-md:self-start"
                    />
                  )}
                  <div>
                    <p className="text-xs font-medium text-sky-700">
                      Structured question <BetaBadge className="ml-1" />
                    </p>
                    {q.stem.body ? (
                      <QuestionText text={q.stem.body} className="font-medium" tableClassName="text-sm" />
                    ) : (
                      <p className="text-sm text-gray-500">No intro · diagram and parts only</p>
                    )}
                  </div>
                </div>
                {canEdit && (
                  <div className={`${QUESTION_ACTIONS} max-md:border-sky-200`}>
                    <Link
                      href={`/admin/sets/${set.id}/structured/${q.stemId}/edit`}
                      className={`${PLAIN_ACTION} max-md:flex-1 max-md:bg-white`}
                    >
                      Edit parts
                    </Link>
                    {!stemAnswered.get(q.stemId!) && (
                      <form action={deleteStructuredQuestion.bind(null, q.stemId!)} className="max-md:flex-1">
                        <SubmitButton pendingText="Deleting…" className={RED_ACTION}>
                          Delete all
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </li>
          )}
          <li
            className={`rounded-lg border bg-white p-4 ${
              q.stemId ? "ml-3 border-sky-200 md:ml-6" : "border-gray-200"
            }`}
          >
            <div className="flex items-start justify-between gap-4 max-md:flex-col max-md:gap-3">
              <div className="flex min-w-0 gap-3 max-md:w-full max-md:flex-col">
                {q.diagramUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={q.diagramUrl}
                    alt=""
                    className="h-16 w-auto max-w-32 shrink-0 rounded-md border border-gray-200 object-contain max-md:h-28 max-md:max-w-full max-md:self-start"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-gray-400">
                      Question {i + 1}
                      {q.stemId && <> · part {q.partLabel || "—"}</>}
                    </p>
                    <ActivePill isActive={q.isActive} className="md:hidden" />
                  </div>
                  <QuestionText text={q.body} className="font-medium" tableClassName="text-sm" />
                  <p className="text-sm text-gray-500">
                    {q.points} marks · {q._count.submissions} submission
                    {q._count.submissions === 1 ? "" : "s"}
                  </p>
                  {q.type === "FREE_RESPONSE" ? (
                    <p className="mb-2 text-sm text-gray-500">
                      Subjective ·{" "}
                      {q.answerMode === "PHOTO"
                        ? "photo of working"
                        : q.answerMode === "BOTH"
                          ? "typed answer + photo of working"
                          : "typed answer"}
                      , marked under Review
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
              <div className={`${QUESTION_ACTIONS} ${canEdit ? "" : "max-md:hidden"}`}>
                <ActivePill isActive={q.isActive} className="max-md:hidden" />
                {canEdit && (
                  <>
                    <Link
                      href={`/admin/sets/${set.id}/questions/${q.id}/edit`}
                      className={`${PLAIN_ACTION} max-md:flex-1`}
                    >
                      Edit
                    </Link>
                    <form action={toggleQuestionActive.bind(null, q.id, !q.isActive)} className="max-md:flex-1">
                      <SubmitButton pendingText="..." className={PLAIN_ACTION}>
                        {q.isActive ? "Deactivate" : "Activate"}
                      </SubmitButton>
                    </form>
                  </>
                )}
                {canEdit && q._count.submissions === 0 && (
                  <form action={deleteQuestion.bind(null, q.id)} className="max-md:flex-1">
                    <SubmitButton pendingText="Deleting…" className={RED_ACTION}>
                      Delete
                    </SubmitButton>
                  </form>
                )}
              </div>
            </div>
          </li>
          </Fragment>
        ))}
        {set.questions.length === 0 && (
          <p className="text-gray-500">No questions in this set yet.</p>
        )}
      </ul>
    </div>
  );
}
