import Link from "next/link";
import { getGradeNames } from "@/lib/grades";
import { getSubjectNames } from "@/lib/subjects";
import { prisma } from "@/lib/prisma";
import { canEditSubject, currentEditableSubjects } from "@/lib/permissions";
import { SubjectAccessNote } from "../../sets/subject-access-note";
import { BulkUpload } from "./bulk-upload";

export default async function BulkPaperUploadPage() {
  const [grades, allSubjects, existing, editable] = await Promise.all([
    getGradeNames(),
    getSubjectNames(),
    // So rows already in the library can be spotted before anything uploads.
    prisma.pastPaper.findMany({ select: { title: true, subject: true, year: true } }),
    currentEditableSubjects(),
  ]);
  // A teacher adds papers only in their own subjects.
  const subjects = allSubjects.filter((s) => canEditSubject(editable, s));

  return (
    <div>
      <Link href="/admin/papers" className="text-sm text-sky-700 hover:underline">
        &larr; Library
      </Link>
      <h1 className="mt-2 mb-2 text-2xl font-bold">Bulk upload past papers</h1>
      <p className="mb-6 max-w-2xl text-sm text-gray-600">
        Choose a folder of PDFs. Each paper is matched with its answer scheme (the file with the
        same name ending in &ldquo;- Answers&rdquo;), and the year, source and paper number are read
        from the file name. Word files and <code>_build</code> folders are left out. Check the table,
        then upload.
      </p>
      {editable !== null && editable.length === 0 ? (
        <SubjectAccessNote editable={editable} />
      ) : (
        <BulkUpload
          grades={grades}
          subjects={subjects}
          existing={existing.map((p) => `${p.subject}|${p.year}|${p.title}`)}
        />
      )}
    </div>
  );
}
