import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getGradeNames } from "@/lib/grades";
import { getSubjectNames } from "@/lib/subjects";
import { RequestRow } from "./request-row";
import { RequestList } from "./request-list";
import { getCentres, centresWithin } from "@/lib/centres";
import { currentVisibleCentreIds } from "@/lib/permissions";
import { getAutoApprove } from "@/lib/auto-approve.server";

const asked = (d: Date) =>
  d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
  });

/** Account requests from the login page, oldest first. */
export default async function AccountRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ approved?: string; unsent?: string }>;
}) {
  const { approved, unsent = "" } = await searchParams;
  const unsentList = unsent.split(",").filter((u) => u === "student" || u === "parent");
  // A teacher sees the requests naming one of their centres; everything else
  // waits for an admin, who sees them all.
  const visible = await currentVisibleCentreIds();
  const [requests, grades, subjects, allCentres, autoApprove] = await Promise.all([
    prisma.accountRequest.findMany({
      where: visible === null ? {} : { centreId: { in: visible } },
      orderBy: { createdAt: "asc" },
    }),
    getGradeNames(),
    getSubjectNames(),
    getCentres(),
    getAutoApprove(),
  ]);
  const centres = centresWithin(allCentres, visible);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Account requests</h1>
        <Link href="/admin/students" className="text-sm text-blue-600 hover:underline">
          Back to students
        </Link>
      </div>
      {approved && unsentList.length > 0 && (
        <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          The account was made, but the email to the {unsentList.join(" and the ")} could not be sent.{" "}
          <Link href={`/admin/students/${encodeURIComponent(approved)}`} className="font-medium underline">
            Open the student
          </Link>{" "}
          to send it again. Until then the parent sees that the account is not verified yet.
        </p>
      )}
      {approved && unsentList.length === 0 && (
        <p className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          Student account created. A link to verify their account (and set their password) has been emailed to them,
          and their parent, if one was given, has been emailed too.
          <br />
          <b>Tell the student to check their Spam folder</b> if the email is not in their inbox, and to mark it
          &ldquo;Not spam&rdquo; - that teaches their mail to let the next one through.
        </p>
      )}
      <p className="mb-4 text-sm text-gray-600">
        Approving makes the student account and emails the student a link to verify it by setting their own password. The
        link works for 7 days; after that they can use &ldquo;Forgot password?&rdquo; on the login page. With a parent&apos;s
        email, the parent gets a parent account too (or, already having one, the student is added to it) and an email
        about it.
        {autoApprove.on && (
          <>
            {" "}
            New requests are approved automatically, up to {autoApprove.perDay} students a day; the ones listed here are
            waiting for you, or for the next day.
          </>
        )}
      </p>

      {grades.length === 0 || subjects.length === 0 ? (
        <p className="rounded-md bg-yellow-50 px-3 py-2 text-sm text-yellow-800">
          Add at least one grade and one subject in{" "}
          <Link href="/admin/master-data" className="underline">
            Master Data
          </Link>{" "}
          before approving requests.
        </p>
      ) : requests.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-500">No requests waiting.</p>
      ) : (
        <RequestList ids={requests.map((r) => r.id)}>
          {requests.map((r) => (
            <RequestRow
              key={r.id}
              request={{
                id: r.id,
                name: r.name,
                email: r.email,
                createdAt: asked(r.createdAt),
                centreId: r.centreId,
                grade: r.grade,
                parentName: r.parentName,
                parentEmail: r.parentEmail,
              }}
              grades={grades}
              subjects={subjects}
              centres={centres}
              allowNoCentre={visible === null}
            />
          ))}
        </RequestList>
      )}
    </div>
  );
}
