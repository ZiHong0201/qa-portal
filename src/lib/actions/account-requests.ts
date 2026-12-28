"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canAssignCentre, requireStaff, visibleCentreIds } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { type Result, authLang, resetLinkOrigin } from "@/lib/password.server";
import { approveAccountRequest, rejectAccountRequest, requestAccount } from "@/lib/account-request.server";
import { logActivity } from "@/lib/activity.server";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export async function requestStudentAccount(_prev: Result, formData: FormData): Promise<Result> {
  return requestAccount(
    {
      name: text(formData.get("name")),
      email: text(formData.get("email")),
      centreId: text(formData.get("centreId")),
      grade: text(formData.get("grade")),
      parentEmail: text(formData.get("parentEmail")),
    },
    await authLang()
  );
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

export type BulkApproveItem = {
  id: string;
  name: string;
  grade: string;
  subjects: string[];
  centreId: string;
  parentName: string;
  parentEmail: string;
};

export type BulkApproveResult = {
  /** The accounts made, with the emails that could not be sent for each. */
  approved: { studentId: string; name: string; unsent: ("student" | "parent")[] }[];
  /** Why a request was left waiting, by request id. */
  errors: Record<string, string>;
};

/**
 * Approves several requests in one go, each exactly as approveRequest would.
 * One after another rather than together: two siblings naming the same parent
 * must not both try to make that parent's account. A request that fails stays
 * on the list with its reason; the rest still go through.
 */
export async function approveRequests(items: BulkApproveItem[]): Promise<BulkApproveResult> {
  const session = await requireStaff();
  const visible = await visibleCentreIds(session);
  const out: BulkApproveResult = { approved: [], errors: {} };
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) return out;
  const h = await headers();
  const origin = resetLinkOrigin(h.get("host"), h.get("x-forwarded-proto"));

  for (const item of items) {
    const id = String(item.id);
    if (visible !== null) {
      const request = await prisma.accountRequest.findUnique({ where: { id }, select: { centreId: true } });
      if (request && !canAssignCentre(visible, request.centreId)) {
        out.errors[id] = "This request is not for one of your centres.";
        continue;
      }
    }
    const centreId = (typeof item.centreId === "string" && item.centreId) || null;
    if (!canAssignCentre(visible, centreId)) {
      out.errors[id] = centreId === null ? "Select a centre." : "Select one of your centres.";
      continue;
    }
    const result = await approveAccountRequest(
      id,
      {
        name: item.name,
        grade: item.grade,
        subjects: Array.isArray(item.subjects) ? item.subjects : [],
        centreId,
        parentName: item.parentName,
        parentEmail: item.parentEmail,
      },
      origin
    );
    if ("error" in result) {
      out.errors[id] = result.error;
      continue;
    }
    const made = await prisma.user.findUnique({ where: { id: result.studentId }, select: { name: true, email: true } });
    await logActivity(
      session,
      "account-request.approve",
      `Approved account request from ${made ? `${made.name} (${made.email})` : "a student"}`,
      result.studentId
    );
    out.approved.push({ studentId: result.studentId, name: made?.name ?? "A student", unsent: result.unsent });
  }
  if (out.approved.length) {
    revalidatePath("/admin/students");
    revalidatePath("/admin/students/requests");
  }
  return out;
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
