import { PaperForm } from "../paper-form";
import { createPaper } from "@/lib/actions/papers";
import { getGradeNames } from "@/lib/grades";
import { getSubjectNames } from "@/lib/subjects";
import { prisma } from "@/lib/prisma";
import { canEditSubject, currentEditableSubjects } from "@/lib/permissions";
import { SubjectAccessNote } from "../../sets/subject-access-note";

export default async function NewPaperPage() {
  const [grades, allSubjects, sources, editable] = await Promise.all([
    getGradeNames(),
    getSubjectNames(),
    prisma.pastPaper.findMany({ distinct: ["source"], select: { source: true } }),
    currentEditableSubjects(),
  ]);
  // A teacher adds papers only in their own subjects.
  const subjects = allSubjects.filter((s) => canEditSubject(editable, s));

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">New past paper</h1>
      {editable !== null && editable.length === 0 ? (
        <SubjectAccessNote editable={editable} />
      ) : (
        <PaperForm
          action={createPaper}
          grades={grades}
          subjects={subjects}
          sources={sources.map((s) => s.source)}
          submitLabel="Add paper"
        />
      )}
    </div>
  );
}
