"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import {
  canAssignCentre,
  requireStaff,
  requireStudentAccess,
  studentsIn,
  visibleCentreIds,
} from "@/lib/permissions";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { loginLimitCleared } from "@/lib/login-limit.server";
import type { FormState } from "./auth";
import { headers } from "next/headers";
import { resetLinkOrigin } from "@/lib/password.server";
import { logActivity } from "@/lib/activity.server";
import { linkParentTx, parentEmailProblem, parseParentInput, sendParentEmail } from "@/lib/parents.server";

/**
 * The centre chosen on a student form: "" for none yet. An admin may leave a
 * student without one; a teacher must pick one of their own centres, or the
 * student would vanish from their list the moment it was saved.
 */
async function parseStudentCentre(
  session: Session,
  value: FormDataEntryValue | null
): Promise<{ centreId: string | null } | { error: string }> {
  const centreId = typeof value === "string" && value !== "" ? value : null;
  const visible = await visibleCentreIds(session);
  if (!canAssignCentre(visible, centreId)) {
    return { error: centreId === null ? "Select a centre." : "Select one of your centres." };
  }
  if (centreId !== null && !(await prisma.centre.findUnique({ where: { id: centreId } }))) {
    return { error: "Select a valid centre." };
  }
  return { centreId };
}

const createStudentSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  grade: z.string().trim().min(1, "Select a grade."),
  subjects: z.array(z.string().trim().min(1)).min(1, "Select at least one subject."),
});

export async function createStudent(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireStaff();

  const parsed = createStudentSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    grade: formData.get("grade"),
    subjects: formData.getAll("subjects"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  const { name, email, password, grade, subjects } = parsed.data;

  const centre = await parseStudentCentre(session, formData.get("centreId"));
  if ("error" in centre) return { error: centre.error };

  // An optional parent, linked (their account made if need be) and emailed.
  const parentInput = parseParentInput(formData.get("parentName"), formData.get("parentEmail"), email);
  if ("error" in parentInput) return parentInput;
  const { parent } = parentInput;

  const [existing, gradeExists, subjectCount, parentProblem] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.grade.findUnique({ where: { name: grade } }),
    prisma.subject.count({ where: { name: { in: subjects } } }),
    parent ? parentEmailProblem(parent.email) : null,
  ]);
  if (existing) {
    return { error: "An account with that email already exists." };
  }
  if (!gradeExists) return { error: "Select a valid grade." };
  if (subjectCount !== subjects.length) return { error: "Select valid subjects." };
  if (parentProblem) return { error: parentProblem };

  const passwordHash = await bcrypt.hash(password, 10);

  const made = await prisma.$transaction(async (tx) => {
    const student = await tx.user.create({
      select: { id: true },
      data: {
        name,
        email,
        passwordHash,
        // Staff chose this password; the student sets their own on first login.
        mustChangePassword: true,
        role: "STUDENT",
        grade,
        centreId: centre.centreId,
        subjects: { create: subjects.map((subject) => ({ subject })) },
      },
    });
    const linked = parent ? await linkParentTx(tx, student.id, parent) : null;
    return { studentId: student.id, parentId: linked?.parentId ?? null };
  });

  await logActivity(session, "student.create", `Created student account for ${name}`, made.studentId);

  revalidatePath("/admin/students");
  if (made.parentId) {
    try {
      const h = await headers();
      await sendParentEmail(made.parentId, made.studentId, resetLinkOrigin(h.get("host"), h.get("x-forwarded-proto")));
    } catch (e) {
      // The student is made either way; the parent can be emailed again from their page.
      console.error("parent email failed:", e instanceof Error ? e.message : e);
      redirect(`/admin/students/${made.studentId}?parentUnsent=1`);
    }
  }
  redirect("/admin/students?created=1");
}

const updateStudentSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.union([z.string().min(8, "Password must be at least 8 characters"), z.literal("")]),
  grade: z.string().trim().min(1, "Select a grade."),
  subjects: z.array(z.string().trim().min(1)).min(1, "Select at least one subject."),
});

export async function updateStudent(
  studentId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const { session, student } = await requireStudentAccess(studentId);
  if (!student) return { error: "Student not found." };

  const parsed = updateStudentSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password") ?? "",
    grade: formData.get("grade"),
    subjects: formData.getAll("subjects"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  const { name, email, password, grade, subjects } = parsed.data;

  const centre = await parseStudentCentre(session, formData.get("centreId"));
  if ("error" in centre) return { error: centre.error };

  const [existing, gradeExists, subjectCount] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.grade.findUnique({ where: { name: grade } }),
    prisma.subject.count({ where: { name: { in: subjects } } }),
  ]);
  if (existing && existing.id !== studentId) {
    return { error: "An account with that email already exists." };
  }
  if (!gradeExists) return { error: "Select a valid grade." };
  if (subjectCount !== subjects.length) return { error: "Select valid subjects." };

  const passwordHash = password ? await bcrypt.hash(password, 10) : undefined;

  await prisma.$transaction([
    prisma.user.updateMany({
      where: { id: studentId, role: "STUDENT" },
      // A password set by staff also lifts any login lock, and is theirs
      // until the student sets their own.
      data: {
        name,
        email,
        // A new address has not been shown to reach them yet.
        ...(email !== student.email ? { verifiedAt: null } : {}),
        grade,
        centreId: centre.centreId,
        ...(passwordHash ? { passwordHash, ...loginLimitCleared, mustChangePassword: true } : {}),
      },
    }),
    prisma.studentSubject.deleteMany({ where: { studentId } }),
    prisma.studentSubject.createMany({
      data: subjects.map((subject) => ({ studentId, subject })),
    }),
  ]);

  await logActivity(
    session,
    "student.update",
    `Updated ${name}'s details${passwordHash ? " and set a new password" : ""}`,
    studentId
  );

  revalidatePath("/admin/students");
  redirect(`/admin/students/${studentId}`);
}

export async function deleteStudent(studentId: string) {
  const { session, student } = await requireStudentAccess(studentId);
  if (!student) return;

  // A parent whose only child this is has nothing left to see: their account
  // goes with the student's. Parents with other children keep theirs.
  const onlyChildOf = (
    await prisma.parentChild.findMany({
      where: { studentId },
      select: { parentId: true, parent: { select: { _count: { select: { children: true } } } } },
    })
  )
    .filter((p) => p.parent._count.children === 1)
    .map((p) => p.parentId);

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: { in: onlyChildOf } } }),
    prisma.user.deleteMany({ where: { id: { in: onlyChildOf }, role: "PARENT" } }),
    prisma.submission.deleteMany({ where: { studentId } }),
    prisma.redemption.deleteMany({ where: { studentId } }),
    prisma.pointAdjustment.deleteMany({ where: { studentId } }),
    // Check-ins block the delete otherwise: their foreign key restricts.
    prisma.checkIn.deleteMany({ where: { studentId } }),
    prisma.studentSubject.deleteMany({ where: { studentId } }),
    prisma.liveResult.deleteMany({ where: { studentId } }),
    // Their feedback is kept: the database unlinks it from the account.
    prisma.user.delete({ where: { id: studentId } }),
  ]);

  await logActivity(
    session,
    "student.delete",
    `Deleted student ${student.name}${onlyChildOf.length ? ` and ${onlyChildOf.length} parent account${onlyChildOf.length === 1 ? "" : "s"}` : ""}`,
    studentId
  );

  revalidatePath("/admin/students");
  redirect("/admin/students?deleted=1");
}

export type StudentListChange = {
  studentId: string;
  grade?: string;
  /** "" takes the student out of every centre (admins only). */
  centreId?: string;
  subjects?: string[];
};

const studentListChangesSchema = z
  .array(
    z.object({
      studentId: z.string().min(1),
      grade: z.string().min(1).optional(),
      centreId: z.string().optional(),
      subjects: z.array(z.string().min(1)).optional(),
    })
  )
  .min(1)
  .max(500);

/**
 * Everything changed on the students list, saved together when Save is
 * pressed, instead of one request per click. All or nothing: one bad row
 * (a student this person cannot see, a grade or centre that was deleted
 * meanwhile) saves none of them, so the list never ends up half saved.
 */
export async function saveStudentListChanges(
  input: StudentListChange[]
): Promise<{ error?: string; saved?: number }> {
  const session = await requireStaff();
  const parsed = studentListChangesSchema.safeParse(input);
  if (!parsed.success) return { error: "Nothing valid to save. Reload the page and try again." };
  const changes = parsed.data;

  const ids = [...new Set(changes.map((c) => c.studentId))];
  if (ids.length !== changes.length) return { error: "A student appears twice. Reload the page and try again." };
  const visible = await visibleCentreIds(session);
  const found = await prisma.user.count({ where: { AND: [{ id: { in: ids } }, studentsIn(visible)] } });
  if (found !== ids.length) {
    return { error: "Some of these students are no longer on your list. Reload the page and try again." };
  }

  const grades = [...new Set(changes.flatMap((c) => (c.grade === undefined ? [] : [c.grade])))];
  if (grades.length && (await prisma.grade.count({ where: { name: { in: grades } } })) !== grades.length) {
    return { error: "A grade no longer exists. Reload the page and try again." };
  }

  const subjects = [...new Set(changes.flatMap((c) => c.subjects ?? []))];
  if (subjects.length && (await prisma.subject.count({ where: { name: { in: subjects } } })) !== subjects.length) {
    return { error: "A subject no longer exists. Reload the page and try again." };
  }

  const centreIds = changes.flatMap((c) => (c.centreId === undefined ? [] : [c.centreId || null]));
  if (centreIds.some((id) => !canAssignCentre(visible, id))) {
    return { error: visible === null ? "Select a valid centre." : "Select one of your centres for every student." };
  }
  const named = [...new Set(centreIds.filter((id): id is string => id !== null))];
  if (named.length && (await prisma.centre.count({ where: { id: { in: named } } })) !== named.length) {
    return { error: "A centre no longer exists. Reload the page and try again." };
  }

  await prisma.$transaction(
    changes.flatMap((c) => {
      const data: Prisma.UserUpdateInput = {};
      if (c.grade !== undefined) data.grade = c.grade;
      if (c.centreId !== undefined) {
        data.centre = c.centreId ? { connect: { id: c.centreId } } : { disconnect: true };
      }
      return [
        ...(Object.keys(data).length ? [prisma.user.update({ where: { id: c.studentId }, data })] : []),
        ...(c.subjects === undefined
          ? []
          : [
              prisma.studentSubject.deleteMany({ where: { studentId: c.studentId } }),
              prisma.studentSubject.createMany({
                data: [...new Set(c.subjects)].map((subject) => ({ studentId: c.studentId, subject })),
              }),
            ]),
      ];
    })
  );

  await logActivity(
    session,
    "student.update",
    `Changed grade, centre or subjects for ${changes.length} student${changes.length === 1 ? "" : "s"} on the students list`,
    changes.length === 1 ? changes[0].studentId : null
  );

  revalidatePath("/admin/students");
  return { saved: changes.length };
}
