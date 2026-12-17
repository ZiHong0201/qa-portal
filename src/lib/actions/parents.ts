"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff, requireStudentAccess } from "@/lib/permissions";
import { getAdminParent, removeParent } from "@/lib/parent-admin.server";
import { prisma } from "@/lib/prisma";
import { type Result, resetLinkOrigin } from "@/lib/password.server";
import { MAIL_SETUP_HINT, mailConfigured } from "@/lib/mailer";
import {
  ParentEmailTaken,
  linkParentTx,
  parentEmailProblem,
  parseParentInput,
  sendParentEmail,
  sendStudentWelcome,
} from "@/lib/parents.server";
import { logActivity } from "@/lib/activity.server";

// Staff linking parents to a student, from the student's page or the
// parent's (/admin/parents). Whoever may manage the student (their centre's
// staff, or the super admin) may do this. Removing a parent's whole account
// needs every one of their children in sight.

async function origin(): Promise<string> {
  const h = await headers();
  return resetLinkOrigin(h.get("host"), h.get("x-forwarded-proto"));
}

const page = (studentId: string) => `/admin/students/${studentId}`;

/** Links a parent by email - making their account if there is none - and emails them. */
export async function addParent(studentId: string, _prev: Result, formData: FormData): Promise<Result> {
  const { session, student } = await requireStudentAccess(studentId);
  if (!student) return { error: "Student not found." };
  if (!mailConfigured()) return { error: `Email is not set up on the server (${MAIL_SETUP_HINT}).` };

  const input = parseParentInput(formData.get("parentName"), formData.get("parentEmail"), student.email);
  if ("error" in input) return input;
  if (!input.parent) return { error: "Enter the parent's name and email." };
  const parent = input.parent;
  const problem = await parentEmailProblem(parent.email);
  if (problem) return { error: problem };

  let linked: { parentId: string; created: boolean };
  try {
    linked = await prisma.$transaction((tx) => linkParentTx(tx, studentId, parent));
  } catch (e) {
    if (e instanceof ParentEmailTaken) return { error: (await parentEmailProblem(parent.email)) ?? "Try again." };
    throw e;
  }
  await logActivity(
    session,
    "parent.create",
    linked.created
      ? `Made a parent account for ${parent.name} (${parent.email}) and linked ${student.name} to it`
      : `Linked ${student.name} to parent ${parent.name} (${parent.email})`,
    studentId
  );
  revalidatePath(page(studentId));
  try {
    await sendParentEmail(linked.parentId, studentId, await origin());
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    return { error: `${parent.email} is linked, but the email could not be sent: ${why}. Use "Send again" below.` };
  }
  return {
    success: linked.created
      ? `Parent account made for ${parent.email}, and a link to verify it emailed to them.`
      : `${student.name} added to ${parent.email}'s parent account. They have been emailed.`,
  };
}

/** Takes the student off a parent's account. The parent's account stays, with any other children. */
export async function unlinkParent(studentId: string, parentId: string): Promise<void> {
  const { session, student } = await requireStudentAccess(studentId);
  if (!student) return;
  const { count } = await prisma.parentChild.deleteMany({ where: { studentId, parentId } });
  if (count > 0) {
    const parent = await prisma.user.findUnique({ where: { id: parentId }, select: { name: true, email: true } });
    await logActivity(
      session,
      "parent.unlink",
      `Unlinked ${student.name} from parent ${parent ? `${parent.name} (${parent.email})` : "account"}`,
      studentId
    );
  }
  revalidatePath(page(studentId));
  revalidatePath(`/admin/parents/${parentId}`);
}

/** Emails a linked parent again: the link to verify, or word that the child is on their account. */
export async function resendParentEmail(studentId: string, parentId: string): Promise<Result> {
  const { student } = await requireStudentAccess(studentId);
  if (!student) return { error: "Student not found." };
  try {
    await sendParentEmail(parentId, studentId, await origin());
  } catch (e) {
    return { error: `The email could not be sent: ${e instanceof Error ? e.message : String(e)}` };
  }
  revalidatePath(page(studentId));
  return { success: "Sent." };
}

/** Emails a student who has not verified their account a new link to. */
export async function resendStudentVerification(studentId: string): Promise<Result> {
  const { student } = await requireStudentAccess(studentId);
  if (!student) return { error: "Student not found." };
  if (student.verifiedAt) return { error: "This account is already verified." };
  try {
    await sendStudentWelcome(student, student.createdAt, await origin());
  } catch (e) {
    return { error: `The email could not be sent: ${e instanceof Error ? e.message : String(e)}` };
  }
  return { success: `A new link to verify the account has been emailed to ${student.email}.` };
}

/**
 * Removes a parent's account, as when the family leaves: their login and their
 * links to their children; the children's accounts stay. Only for staff who
 * can see every one of the parent's children, so one centre cannot take away
 * a parent another centre's student still has.
 */
export async function removeParentAccount(parentId: string): Promise<Result> {
  const session = await requireStaff();
  const parent = await getAdminParent(session, parentId);
  if (!parent) return { error: "Parent not found." };
  if (!parent.canRemove) {
    return { error: "This parent also has a child at a centre you cannot see, so only an admin of both can remove the account." };
  }
  await removeParent(parentId);
  await logActivity(session, "parent.delete", `Removed parent account ${parent.name} (${parent.email})`, parentId);
  revalidatePath("/admin/parents");
  for (const c of parent.children) revalidatePath(page(c.id));
  redirect("/admin/parents?removed=1");
}
