import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { canEditSubject, currentEditableSubjects } from "@/lib/permissions";
import { BetaBadge } from "@/components/beta-badge";
import { StructuredForm } from "../structured-form";
import { createStructuredQuestion } from "@/lib/actions/structured";

export default async function NewStructuredQuestionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [set, editable] = await Promise.all([
    prisma.questionSet.findUnique({ where: { id } }),
    currentEditableSubjects(),
  ]);
  if (!set) notFound();
  if (!canEditSubject(editable, set.subject)) redirect(`/admin/sets/${set.id}`);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-2xl font-bold">New structured question <BetaBadge className="ml-1" />
      </h1>
      <p className="mb-6 text-sm text-gray-500">
        In &ldquo;{set.title}&rdquo; · one diagram with several written parts, like an SPM Section A
        question
      </p>
      <StructuredForm
        action={createStructuredQuestion.bind(null, set.id)}
        submitLabel="Create structured question"
      />
    </div>
  );
}
