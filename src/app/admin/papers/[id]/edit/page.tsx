import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { canEditSubject, currentEditableSubjects } from "@/lib/permissions";
import { updatePaper } from "@/lib/actions/papers";
import { getGradeNames } from "@/lib/grades";
import { getSubjectNames } from "@/lib/subjects";
import { PaperForm } from "../../paper-form";

export default async function EditPaperPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [paper, grades, allSubjects, sources, editable] = await Promise.all([
    prisma.pastPaper.findUnique({ where: { id }, include: { grades: true } }),
    getGradeNames(),
    getSubjectNames(),
    prisma.pastPaper.findMany({ distinct: ["source"], select: { source: true } }),
    currentEditableSubjects(),
  ]);
  if (!paper) notFound();
  if (!canEditSubject(editable, paper.subject)) redirect("/admin/papers");
  // It can only be moved into a subject the teacher also has.
  const subjects = allSubjects.filter((s) => canEditSubject(editable, s));

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">Edit past paper</h1>
      <PaperForm
        action={updatePaper.bind(null, paper.id)}
        grades={grades}
        subjects={subjects}
        sources={sources.map((s) => s.source)}
        submitLabel="Save changes"
        initial={{
          title: paper.title,
          grades: paper.grades.map((g) => g.grade),
          subject: paper.subject,
          year: paper.year,
          source: paper.source,
          paper: paper.paper,
          notes: paper.notes,
          fileName: paper.fileName,
          fileSize: paper.fileSize,
          answersName: paper.answersName,
          answersSize: paper.answersSize,
        }}
      />
    </div>
  );
}
