import Link from "next/link";
import { StaffForm } from "../staff-form";
import { createStaff } from "@/lib/actions/staff";
import { getSubjectNames } from "@/lib/subjects";
import { centresWithin, getCentres } from "@/lib/centres";
import { currentVisibleCentreIds } from "@/lib/permissions";

export default async function NewStaffPage() {
  const [subjects, allCentres, visible] = await Promise.all([
    getSubjectNames(),
    getCentres(),
    currentVisibleCentreIds(),
  ]);
  // Only your own centres to give out, unless you are the super admin.
  const centres = centresWithin(allCentres, visible);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-1 text-2xl font-bold">Invite staff</h1>
      <p className="mb-6 text-sm text-gray-600">
        They are emailed a link to choose their own password, and their account is created when
        they do. Until then the invitation waits on the Staff page, where you can send it again or
        cancel it. What they can do is decided by the role below.
      </p>
      <StaffForm
        action={createStaff}
        subjects={subjects}
        centres={centres}
        allowNoCentre={visible === null}
        submitLabel="Send invitation"
      />
      <Link href="/admin/staff" className="mt-4 inline-block text-sm text-sky-700 hover:underline">
        ← Back to staff
      </Link>
    </div>
  );
}
