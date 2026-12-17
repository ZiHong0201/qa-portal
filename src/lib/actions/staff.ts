"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import { canManageCentreKept, requireAdmin, staffVisibleTo, visibleCentreIds } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { loginLimitCleared } from "@/lib/login-limit.server";
import type { FormState } from "./auth";
import { parseCentreIds } from "@/lib/centres";
import { resetLinkOrigin } from "@/lib/password.server";
import { inviteStaff, inviteVisibleTo, resendInvite } from "@/lib/staff-invite.server";
import { logActivity } from "@/lib/activity.server";

/**
 * Staff accounts - teachers and admins.
 *
 * Admin-only throughout, including the listing: an account that can grade work
 * and adjust points is a lever on every student's marks, so who holds one is
 * the admin's business rather than a teacher's. An account that can make more
 * admins, doubly so.
 *
 * A new staff account starts as an invitation (see src/lib/staff-invite.server.ts):
 * the admin says who and what, the person is emailed a link, and the account
 * is created when they open it and choose their own password.
 *
 * Staff are plain users with role TEACHER or ADMIN - no grade, and none of
 * the StudentSubject rows that say what a student studies. A teacher instead
 * has TeacherSubject rows: the subjects whose sets they may edit (see
 * src/lib/permissions.ts). Admins edit every subject, so an admin keeps none -
 * a stale list would only mislead whoever reads it after a demotion. Both
 * roles have TeacherCentre rows: the centres whose students they see. A
 * centre's admin gives out only their own centres, and at least one, so
 * nobody they create falls out of their sight; only the super admin may
 * leave someone with none.
 *
 * Two rules run through every function here, and both exist to stop the portal
 * being locked away from its owner:
 *
 *   - the last admin cannot be deleted, demoted, or have their access revoked,
 *     because an admin is the only account that can create another one; and
 *   - nobody can do any of those things to themselves, which is the same
 *     mistake made by hand instead of by arithmetic.
 *
 * And one more: the super admin (see src/lib/permissions.ts) does not exist as
 * far as any other admin is concerned. staffOrNull will not find it for them,
 * so every action here answers "not found", and it is left out of their count
 * of admins, so the last-admin rule reads the same as the list they see.
 */

const ROLES = ["TEACHER", "ADMIN"] as const;

const inviteSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  role: z.enum(ROLES, { message: "Choose teacher or admin." }),
});

/**
 * The subjects ticked on the form, checked against master data. Only a
 * teacher keeps any; for an admin the list is ignored and comes back empty.
 */
async function parseTeachingSubjects(
  formData: FormData,
  role: (typeof ROLES)[number]
): Promise<{ subjects: string[] } | { error: string }> {
  if (role !== "TEACHER") return { subjects: [] };
  const subjects = [
    ...new Set(formData.getAll("subjects").filter((s): s is string => typeof s === "string")),
  ];
  if (subjects.length === 0) return { subjects };
  const valid = await prisma.subject.count({ where: { name: { in: subjects } } });
  if (valid !== subjects.length) return { error: "Select valid subjects." };
  return { subjects };
}

/**
 * The centres ticked on the form - whose students this teacher or admin sees.
 * Someone who is not the super admin may give out only their own centres,
 * and at least one of them.
 */
async function parseStaffCentres(
  formData: FormData,
  session: Session
): Promise<{ centreIds: string[] } | { error: string }> {
  const parsed = await parseCentreIds(formData);
  if ("error" in parsed) return parsed;
  if (!canManageCentreKept(await visibleCentreIds(session), parsed.centreIds)) {
    return { error: "Tick at least one centre, and only your own." };
  }
  return parsed;
}

/**
 * Invites someone to be staff: nothing is created yet but the invitation and
 * the email with its link. The account appears when they open it and choose
 * a password.
 */
export async function createStaff(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();

  const parsed = inviteSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, role } = parsed.data;

  const teaching = await parseTeachingSubjects(formData, role);
  if ("error" in teaching) return { error: teaching.error };
  const centres = await parseStaffCentres(formData, session);
  if ("error" in centres) return { error: centres.error };

  const h = await headers();
  const result = await inviteStaff(
    { name, email, role, subjects: teaching.subjects, centreIds: centres.centreIds },
    session.user.id,
    resetLinkOrigin(h.get("host"), h.get("x-forwarded-proto"))
  );
  // Even when the email fails the invitation may be saved, and belongs on the
  // Staff page with its Resend button.
  revalidatePath("/admin/staff");
  if (result.error) return { error: result.error };
  await logActivity(session, "invite.create", `Invited ${name} (${email}) to join as ${role === "ADMIN" ? "an admin" : "a teacher"}`);
  redirect(`/admin/staff?invited=${encodeURIComponent(email)}`);
}

/** Emails a waiting invitation again, with a new link. */
export async function resendStaffInvite(inviteId: string): Promise<{ error?: string; success?: string }> {
  const session = await requireAdmin();
  const invite = await inviteOrNull(inviteId, session);
  if (!invite) return { error: "Invitation not found." };
  const h = await headers();
  const result = await resendInvite(inviteId, resetLinkOrigin(h.get("host"), h.get("x-forwarded-proto")));
  if (!result.error) {
    await logActivity(session, "invite.resend", `Resent the staff invitation to ${invite.name} (${invite.email})`, inviteId);
  }
  revalidatePath("/admin/staff");
  return result;
}

/** Withdraws a waiting invitation: its link stops working and no account is made. */
export async function cancelStaffInvite(inviteId: string): Promise<{ error?: string }> {
  const session = await requireAdmin();
  const invite = await inviteOrNull(inviteId, session);
  if (!invite) return { error: "Invitation not found." };
  await prisma.staffInvite.deleteMany({ where: { id: inviteId } });
  await logActivity(session, "invite.delete", `Cancelled the staff invitation to ${invite.name} (${invite.email})`, inviteId);
  revalidatePath("/admin/staff");
  return {};
}

/** An invitation this admin may act on, or null. */
async function inviteOrNull(id: string, session: Session) {
  const invite = await prisma.staffInvite.findUnique({ where: { id } });
  if (!invite || !inviteVisibleTo(await visibleCentreIds(session), invite)) return null;
  return invite;
}

// Same fields, except that leaving the password blank keeps the current one -
// editing a name should not force the admin to invent a new password and go
// and tell someone about it.
const updateSchema = inviteSchema.extend({
  password: z.union([z.string().min(8, "Password must be at least 8 characters"), z.literal("")]),
});

export async function updateStaff(
  staffId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();

  const parsed = updateSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password") ?? "",
    role: formData.get("role"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password, role } = parsed.data;

  const teaching = await parseTeachingSubjects(formData, role);
  if ("error" in teaching) return { error: teaching.error };
  const staff = await staffOrNull(staffId, session);
  // Guarding the role as well as the id: this must not become a way to rename
  // a student, or to quietly reset their password.
  if (!staff) return { error: "Staff account not found." };

  // Your own centres are not yours to change - untick the last and you would
  // see nothing, tick another and you would reach past your own centre. The
  // form does not offer them; this keeps what is there.
  const isSelf = staffId === session.user.id;
  const centres = isSelf
    ? { centreIds: (await prisma.teacherCentre.findMany({ where: { teacherId: staffId } })).map((t) => t.centreId) }
    : await parseStaffCentres(formData, session);
  if ("error" in centres) return { error: centres.error };

  if (staff.role === "ADMIN" && role !== "ADMIN") {
    const blocked = await blockedFromLosingAdmin(staffId, session);
    if (blocked) return { error: blocked };
  }

  const clash = await prisma.user.findUnique({ where: { email } });
  if (clash && clash.id !== staffId) {
    return { error: "An account with that email already exists." };
  }

  const passwordHash = password ? await bcrypt.hash(password, 10) : undefined;
  await prisma.$transaction([
    prisma.user.update({
      where: { id: staffId },
      // A password set by the admin also lifts any login lock. It is the
      // admin's choice, so the account holder sets their own on next login -
      // unless the admin is setting their own here.
      data: {
        name,
        email,
        role,
        ...(passwordHash
          ? { passwordHash, ...loginLimitCleared, mustChangePassword: staffId !== session.user.id }
          : {}),
      },
    }),
    prisma.teacherSubject.deleteMany({ where: { teacherId: staffId } }),
    prisma.teacherSubject.createMany({
      data: teaching.subjects.map((subject) => ({ teacherId: staffId, subject })),
    }),
    prisma.teacherCentre.deleteMany({ where: { teacherId: staffId } }),
    prisma.teacherCentre.createMany({
      data: centres.centreIds.map((centreId) => ({ teacherId: staffId, centreId })),
    }),
  ]);

  await logActivity(
    session,
    "staff.update",
    `Updated the ${role === "ADMIN" ? "admin" : "teacher"} account for ${name}${password ? " and set a new password" : ""}`,
    staffId
  );
  revalidatePath("/admin/staff");
  redirect("/admin/staff?saved=1");
}

/**
 * Removes a staff account entirely.
 *
 * Anyone who has authored or marked anything cannot be deleted: question sets,
 * questions, catalogue items, notices and point adjustments all record who
 * created them, and the database refuses to orphan those rows. That is the
 * right answer rather than an obstacle - deleting the author of a live
 * question set would take the set with it. Such an account has its access
 * revoked instead, which keeps the authorship intact.
 */
export async function deleteStaff(staffId: string): Promise<{ error?: string }> {
  const session = await requireAdmin();

  const staff = await staffOrNull(staffId, session);
  if (!staff) return { error: "Staff account not found." };

  if (staffId === session.user.id) {
    return { error: "You cannot delete your own account." };
  }
  if (staff.role === "ADMIN") {
    const blocked = await blockedFromLosingAdmin(staffId, session);
    if (blocked) return { error: blocked };
  }

  const authored = await authoredCount(staffId);
  if (authored > 0) {
    return {
      error:
        `This account has created ${authored} item${authored === 1 ? "" : "s"} ` +
        `(sets, simulations, questions, catalogue entries, notices, point adjustments or markings) ` +
        `and cannot be deleted without deleting those too. Revoke their access instead.`,
    };
  }

  await prisma.user.delete({ where: { id: staffId } });
  await logActivity(session, "staff.delete", `Deleted the ${staff.role === "ADMIN" ? "admin" : "teacher"} account for ${staff.name}`, staffId);
  revalidatePath("/admin/staff");
  return {};
}

/**
 * Revokes staff access without touching what they made.
 *
 * Demoting to STUDENT is what the schema allows - there is no "disabled" flag -
 * and it fails safe: the account keeps working but sees only the student side,
 * with no sets to grade and no points to adjust. A demoted account has no
 * enrolments, so it has nothing to answer either.
 */
export async function revokeStaff(staffId: string): Promise<{ error?: string }> {
  const session = await requireAdmin();

  const staff = await staffOrNull(staffId, session);
  if (!staff) return { error: "Staff account not found." };

  if (staff.role === "ADMIN") {
    const blocked = await blockedFromLosingAdmin(staffId, session);
    if (blocked) return { error: blocked };
  }

  // Their subjects and centres go too: restoring access later should be a
  // fresh decision about what they may edit, not a quiet return of last
  // term's list.
  await prisma.$transaction([
    prisma.user.update({ where: { id: staffId }, data: { role: "STUDENT" } }),
    prisma.teacherSubject.deleteMany({ where: { teacherId: staffId } }),
    prisma.teacherCentre.deleteMany({ where: { teacherId: staffId } }),
  ]);
  await logActivity(session, "staff.revoke", `Revoked staff access for ${staff.name}`, staffId);
  revalidatePath("/admin/staff");
  return {};
}

/** A staff account the acting admin may see, or null - for a student too. */
async function staffOrNull(id: string, session: Session) {
  const user = await prisma.user.findFirst({
    where: { AND: [{ id }, await staffVisibleTo(session)] },
    select: { id: true, name: true, role: true },
  });
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) return null;
  return user;
}

/**
 * Why this account may not stop being an admin, or null if it may.
 *
 * Covers the two ways to end up locked out: removing the only admin, and
 * removing yourself. The second is refused even when another admin remains,
 * because it is nearly always a misclick on the wrong row - an admin who
 * genuinely wants to step down can be demoted by the colleague taking over,
 * which also proves that colleague's access works before the first one gives
 * theirs up.
 */
async function blockedFromLosingAdmin(
  targetId: string,
  session: Session
): Promise<string | null> {
  if (targetId === session.user.id) {
    return "You cannot remove your own admin access. Ask the other admin to do it.";
  }
  const admins = await prisma.user.count({ where: { role: "ADMIN", ...(await staffVisibleTo(session)) } });
  if (admins <= 1) {
    return "This is the only admin account. Create another admin first - otherwise nobody would be left who can.";
  }
  return null;
}

async function authoredCount(userId: string): Promise<number> {
  const [sets, simulations, questions, items, adjustments, notices, popups, reviews, quests] = await Promise.all([
    prisma.questionSet.count({ where: { createdById: userId } }),
    prisma.simulation.count({ where: { createdById: userId } }),
    prisma.question.count({ where: { createdById: userId } }),
    prisma.catalogueItem.count({ where: { createdById: userId } }),
    prisma.pointAdjustment.count({ where: { createdById: userId } }),
    prisma.announcement.count({ where: { createdById: userId } }),
    prisma.popupAd.count({ where: { createdById: userId } }),
    // Submission.reviewer is optional, so a delete would not be refused here -
    // it would quietly null the field and lose the record of who marked the
    // work. Counted with the rest so that never happens silently.
    prisma.submission.count({ where: { reviewerId: userId } }),
    prisma.classQuest.count({ where: { createdById: userId } }),
  ]);
  return sets + simulations + questions + items + adjustments + notices + popups + reviews + quests;
}
