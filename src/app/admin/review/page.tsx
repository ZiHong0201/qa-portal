import { prisma } from "@/lib/prisma";
import { currentVisibleStudentsWhere } from "@/lib/permissions";
import { reviewSubmission } from "@/lib/actions/submissions";
import { SubmitButton } from "@/components/submit-button";
import Link from "next/link";

/**
 * Answers shown at once. A page of 20 reads ~20 rows through the
 * (status, createdAt) index; the whole pending pile, at hundreds of students,
 * would be thousands of rows per load and a page too long to use.
 */
const PAGE_SIZE = 20;

/**
 * The question's own stem, without any passage stacked above it.
 *
 * Imported reading questions put the shared extract in the body, separated
 * from the stem by a rule, so that a student answering one card at a time can
 * still see what they are reading about. Here only the stem is wanted.
 */
function stemOf(body: string, limit = 120): string {
  const stem = body.split("──────────").pop()!.trim();
  return stem.length > limit ? `${stem.slice(0, limit).trimEnd()}…` : stem;
}

/**
 * The marking note, without repeating the label.
 *
 * Imported written questions store their expected answer as "Answer: pace",
 * which reads correctly to the student after they answer. Under the "Scheme:"
 * heading here that prefix just says the same thing twice.
 */
function schemeNote(explanation: string): string {
  return explanation.replace(/^Answer:\s*/i, "");
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: rawPage } = await searchParams;
  const page = Math.max(1, Math.floor(Number(rawPage)) || 1);
  const rows = await prisma.submission.findMany({
    // A teacher marks their own centres' students; an admin marks everyone's.
    where: { status: "PENDING", student: await currentVisibleStudentsWhere() },
    include: {
      question: { include: { stem: { select: { body: true, diagramUrl: true } } } },
      student: true,
      photos: { orderBy: { order: "asc" }, select: { url: true } },
    },
    // Oldest first, so nobody's answer waits behind newer ones.
    orderBy: { createdAt: "asc" },
    skip: (page - 1) * PAGE_SIZE,
    // One extra, only to know whether there is a next page.
    take: PAGE_SIZE + 1,
  });
  const hasMore = rows.length > PAGE_SIZE;
  const pending = rows.slice(0, PAGE_SIZE);

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Pending review</h1>
      <p className="mb-6 text-sm text-gray-500">
        Oldest first, {PAGE_SIZE} at a time. Marked answers leave the list, so the next ones move
        up.
      </p>
      {pending.length === 0 && (
        <p className="text-gray-500">
          {page > 1 ? "No more answers on this page." : "Nothing to review right now."}
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {pending.map((s) => (
          <li key={s.id} className="rounded-lg border border-gray-200 bg-white p-4">
            <p className="text-sm text-gray-500">
              {/* Only the last line of the body: a reading-comprehension
                  question carries its whole passage, and the row is a summary,
                  not the paper. The stem is what identifies the question. */}
              {s.student.name} ·{" "}
              {s.question.partLabel && (
                <span className="font-semibold text-gray-700">{s.question.partLabel} </span>
              )}
              &ldquo;{stemOf(s.question.body)}&rdquo; · up to {s.question.points} marks
            </p>
            {s.question.stem && (s.question.stem.diagramUrl || s.question.stem.body) && (
              // The diagram the part refers to: a structured question's answer
              // often only makes sense next to it ("label X on the diagram").
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-sky-700">
                  Show the question&apos;s intro and diagram
                </summary>
                <div className="mt-2 flex flex-col gap-2 rounded-md border border-sky-100 bg-sky-50/50 p-3">
                  {s.question.stem.body && (
                    <p className="whitespace-pre-wrap text-gray-700">{s.question.stem.body}</p>
                  )}
                  {s.question.stem.diagramUrl && (
                    <a href={s.question.stem.diagramUrl} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={s.question.stem.diagramUrl}
                        alt="Diagram"
                        className="max-h-64 w-auto max-w-full rounded-md border border-sky-200 bg-white"
                      />
                    </a>
                  )}
                </div>
              </details>
            )}
            {/* With photos of working, the photos take the wide column and the
                scheme and marks sit beside them, staying in view while the
                teacher scrolls down a long solution. */}
            <div
              className={
                s.photos.length > 0
                  ? "md:grid md:grid-cols-[minmax(0,1fr)_17rem] md:items-start md:gap-4"
                  : ""
              }
            >
            {s.photos.length > 0 && (
              // The student's working, big enough to read; tap to open it
              // full size and zoom.
              <div className="my-3 flex flex-col gap-2">
                <p className="text-xs font-medium text-gray-500">
                  Working · {s.photos.length} photo{s.photos.length === 1 ? "" : "s"} · tap to open
                  full size
                </p>
                {s.photos.map((p, i) => (
                  <a key={p.url} href={p.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.url}
                      alt={`Photo ${i + 1} of the student's working`}
                      className="max-h-[75vh] w-auto max-w-full rounded-md border border-gray-200"
                    />
                  </a>
                ))}
              </div>
            )}
            <div className={s.photos.length > 0 ? "md:sticky md:top-24 md:mt-3" : ""}>
            {s.answerText && (
              <p className="my-3 whitespace-pre-wrap rounded-md bg-gray-50 p-3">{s.answerText}</p>
            )}
            {/* What the marking scheme wants. Without it a one-word answer is
                unmarkable without going back to the PDF - the question body
                above only says "write the word that belongs in gap (37)". */}
            {s.question.explanation && (
              <p className="mb-3 whitespace-pre-wrap rounded-md border border-sky-100 bg-sky-50 px-3 py-2 text-sm text-sky-900">
                <span className="font-medium">Scheme:</span> {schemeNote(s.question.explanation)}
              </p>
            )}
            <form action={reviewSubmission.bind(null, s.id)} className="flex flex-col gap-2">
              <textarea
                name="comment"
                rows={2}
                maxLength={1000}
                placeholder="Comment for the student (optional), e.g. Show the formula before substituting."
                aria-label="Comment for the student"
                className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
              />
              <div className="flex items-center gap-3">
              <input
                type="number"
                name="points"
                min={0}
                max={s.question.points}
                defaultValue={s.question.points}
                className="w-20 rounded-md border border-gray-300 px-2 py-1"
              />
              <SubmitButton
                name="decision"
                value="APPROVED"
                pendingText="..."
                className="rounded-md bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700"
              >
                Approve
              </SubmitButton>
              <SubmitButton
                name="decision"
                value="REJECTED"
                pendingText="..."
                className="rounded-md bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700"
              >
                Reject
              </SubmitButton>
              </div>
            </form>
            </div>
            </div>
          </li>
        ))}
      </ul>
      {(page > 1 || hasMore) && (
        <div className="mt-6 flex justify-between text-sm">
          {page > 1 ? (
            <Link href={`/admin/review?page=${page - 1}`} className="text-blue-600 hover:underline">
              &larr; Previous {PAGE_SIZE}
            </Link>
          ) : (
            <span />
          )}
          {hasMore && (
            <Link href={`/admin/review?page=${page + 1}`} className="text-blue-600 hover:underline">
              Next {PAGE_SIZE} &rarr;
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
