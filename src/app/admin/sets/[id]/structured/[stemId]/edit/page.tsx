import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { canEditSubject, currentEditableSubjects } from "@/lib/permissions";
import { BetaBadge } from "@/components/beta-badge";
import { StructuredForm } from "../../structured-form";
import { updateStructuredQuestion } from "@/lib/actions/structured";

export default async function EditStructuredQuestionPage({
  params,
}: {
  params: Promise<{ id: string; stemId: string }>;
}) {
  const { id, stemId } = await params;
  const [stem, editable] = await Promise.all([
    prisma.questionStem.findUnique({
      where: { id: stemId },
      include: {
        questionSet: { select: { subject: true, title: true } },
        parts: {
          orderBy: { createdAt: "asc" },
          include: { _count: { select: { submissions: true } } },
        },
      },
    }),
    currentEditableSubjects(),
  ]);
  if (!stem || stem.questionSetId !== id) notFound();
  if (!canEditSubject(editable, stem.questionSet.subject)) redirect(`/admin/sets/${id}`);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-2xl font-bold">Edit structured question <BetaBadge className="ml-1" />
      </h1>
      <p className="mb-6 text-sm text-gray-500">In &ldquo;{stem.questionSet.title}&rdquo;</p>
      <StructuredForm
        action={updateStructuredQuestion.bind(null, stem.id)}
        submitLabel="Save changes"
        initial={{
          body: stem.body,
          diagramUrl: stem.diagramUrl,
          parts: stem.parts.map((p) => ({
            id: p.id,
            label: p.partLabel ?? "",
            body: p.body,
            points: p.points,
            explanation: p.explanation,
            answerMode: p.answerMode,
            submissionCount: p._count.submissions,
          })),
        }}
      />
    </div>
  );
}
