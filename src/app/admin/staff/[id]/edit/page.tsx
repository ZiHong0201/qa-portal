import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { StaffForm } from "../../staff-form";
import { updateStaff } from "@/lib/actions/staff";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin, staffVisibleTo, visibleCentreIds } from "@/lib/permissions";
import { getSubjectNames } from "@/lib/subjects";
import { centresWithin, getCentres } from "@/lib/centres";

export default async function EditStaffPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!isAdmin(session)) redirect("/admin");
  // The super admin is not found by anyone else: same 404 as a wrong id.
  const [visible, myCentres] = await Promise.all([staffVisibleTo(session), visibleCentreIds(session)]);
  const [staff, adminCount, subjects, allCentres] = await Promise.all([
    prisma.user.findFirst({
      where: { AND: [{ id }, visible] },
      include: { teachingSubjects: true, teachingCentres: true },
    }),
    prisma.user.count({ where: { role: "ADMIN", ...visible } }),
    getSubjectNames(),
    getCentres(),
  ]);
  if (!staff || (staff.role !== "TEACHER" && staff.role !== "ADMIN")) notFound();

  // The same two rules the action enforces, said in advance so the radio is
  // not offered and then refused. The action still checks - this is the
  // courtesy, not the guard.
  const roleLocked =
    staff.role === "ADMIN" && session.user.id === staff.id
      ? "You cannot change your own role. Another admin can do it for you."
      : staff.role === "ADMIN" && adminCount <= 1
        ? "This is the only admin account, so its role cannot be changed. Create a second admin first."
        : undefined;

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">Edit {staff.name}</h1>
      <StaffForm
        action={updateStaff.bind(null, staff.id)}
        initial={{
          name: staff.name,
          email: staff.email,
          role: staff.role,
          subjects: staff.teachingSubjects.map((t) => t.subject),
          centreIds: staff.teachingCentres.map((t) => t.centreId),
        }}
        subjects={subjects}
        centres={centresWithin(allCentres, myCentres)}
        allowNoCentre={myCentres === null}
        submitLabel="Save changes"
        roleLocked={roleLocked}
        centresLocked={
          staff.id === session.user.id && myCentres !== null
            ? "You cannot change your own centres. Ask the super admin."
            : undefined
        }
      />
      <Link href="/admin/staff" className="mt-4 inline-block text-sm text-sky-700 hover:underline">
        ← Back to staff
      </Link>
    </div>
  );
}
