import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { canEditSubject, currentEditableSubjects } from "@/lib/permissions";
import { QuestionForm } from "../../question-form";
import { updateQuestion } from "@/lib/actions/questions";

export default async function EditQuestionPage({
  params,
}: {
  params: Promise<{ id: string; qid: string }>;
}) {
  const { id, qid } = await params;
  const [question, editable] = await Promise.all([
    prisma.question.findUnique({
      where: { id: qid },
      include: {
        choices: { orderBy: { order: "asc" } },
        _count: { select: { submissions: true } },
        questionSet: { select: { subject: true } },
      },
    }),
    currentEditableSubjects(),
  ]);
  if (!question || question.questionSetId !== id) notFound();
  if (!canEditSubject(editable, question.questionSet.subject)) redirect(`/admin/sets/${id}`);
  // A part of a structured question is edited together with its siblings.
  if (question.stemId) redirect(`/admin/sets/${id}/structured/${question.stemId}/edit`);

  const action = updateQuestion.bind(null, question.id);

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">Edit question</h1>
      <QuestionForm
        action={action}
        submitLabel="Save changes"
        submissionCount={question._count.submissions}
        initial={{
          type: question.type,
          answerMode: question.answerMode,
          body: question.body,
          points: question.points,
          explanation: question.explanation,
          diagramUrl: question.diagramUrl,
          choices: question.choices.map((c) => ({ text: c.text, isCorrect: c.isCorrect })),
        }}
      />
    </div>
  );
}
