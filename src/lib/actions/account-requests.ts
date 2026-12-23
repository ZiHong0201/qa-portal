"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canAssignCentre, requireStaff, visibleCentreIds } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { type Result, authLang, resetLinkOrigin } from "@/lib/password.server";
import { approveAccountRequest, autoApproveRequest, rejectAccountRequest, requestAccount } from "@/lib/account-request.server";
import { logActivity, logSystemActivity } from "@/lib/activity.server";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export async function requestStudentAccount(_prev: Result, formData: FormData): Promise<Result> {
  const email = text(formData.get("email"));
  const result = await requestAccount(
    {
      name: text(formData.get("name")),
      email,
      centreId: text(formData.get("centreId")),
      grade: text(formData.get("grade")),
      parentEmail: text(formData.get("parentEmail")),
    },
    await authLang()
  );
  if (result.success) {
    // Approve it at once with the grade's default subjects, where we can.
    // The visitor sees the same answer either way (see requestAccount), and
    // anything that cannot be auto-approved simply waits for a teacher.
    try {
      const h = await headers();
      const auto = await autoApproveRequest(email, resetLinkOrigin(h.get("host"), h.get("x-forwarded-proto")));
      if ("studentId" in auto) {
        const made = await prisma.user.findUnique({ where: { id: auto.studentId }, select: { name: true, email: true, grade: true } });
        const unsent = auto.unsent.length ? ` (email not sent to: ${auto.unsent.join(", ")})` : "";
        await logSystemActivity(
          "account-request.auto-approve",
          `Auto-approved account request from ${made ? `${made.name} (${made.email}), ${made.grade ?? "no grade"}` : "a student"}${unsent}`,
          auto.studentId
        );
        revalidatePath("/admin/students");
        revalidatePath("/admin/students/requests");
      }
    } catch (e) {
      console.error("auto approval failed:", e instanceof Error ? e.message : e);
    }
  }
  return result;
}

/**
 * A teacher deals with the requests naming one of their centres; a request
 * naming none, or another centre, waits for an admin or that centre's teacher.
 */
async function requireRequestAccess(requestId: string) {
  const session = await requireStaff();
  const visible = await visibleCentreIds(session);
  if (visible !== null) {
    const request = await prisma.accountRequest.findUnique({ where: { id: requestId }, select: { centreId: true } });
    if (request && !canAssignCentre(visible, request.centreId)) throw new Error("Forbidden");
  }
  return { session, visible };
}

export async function approveRequest(requestId: string, _prev: Result, formData: FormData): Promise<Result> {
  const { session, visible } = await requireRequestAccess(requestId);
  const centreId = text(formData.get("centreId")) || null;
  if (!canAssignCentre(visible, centreId)) {
    return { error: centreId === null ? "Select a centre." : "Select one of your centres." };
  }
  const h = await headers();
  const result = await approveAccountRequest(
    requestId,
    {
      name: formData.get("name"),
      grade: formData.get("grade"),
      subjects: formData.getAll("subjects"),
      centreId,
      parentName: formData.get("parentName"),
      parentEmail: formData.get("parentEmail"),
    },
    // The same rule as reset links: only ever one of our own sites.
    resetLinkOrigin(h.get("host"), h.get("x-forwarded-proto"))
  );
  if ("error" in result) return result;
  const made = await prisma.user.findUnique({ where: { id: result.studentId }, select: { name: true, email: true } });
  await logActivity(
    session,
    "account-request.approve",
    `Approved account request from ${made ? `${made.name} (${made.email})` : "a student"}`,
    result.studentId
  );
  // The approved row leaves the list, taking its form with it, so the
  // confirmation has to be the page's rather than the form's.
  revalidatePath("/admin/students");
  const params = new URLSearchParams({ approved: result.studentId });
  if (result.unsent.length) params.set("unsent", result.unsent.join(","));
  redirect(`/admin/students/requests?${params}`);
}

export async function rejectRequest(requestId: string) {
  const { session } = await requireRequestAccess(requestId);
  const request = await prisma.accountRequest.findUnique({ where: { id: requestId }, select: { name: true, email: true } });
  await rejectAccountRequest(requestId);
  if (request) {
    await logActivity(session, "account-request.reject", `Rejected account request from ${request.name} (${request.email})`, requestId);
  }
  revalidatePath("/admin/students");
  revalidatePath("/admin/students/requests");
}
