"use server";

import { acceptInvite } from "@/lib/staff-invite.server";
import type { Result } from "@/lib/password.server";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

/** The form on /staff-invite: choosing a password, which creates the account. */
export async function acceptStaffInvite(
  token: string,
  _prev: Result & { login?: string },
  formData: FormData
): Promise<Result & { login?: string }> {
  return acceptInvite(token, text(formData.get("password")), text(formData.get("confirm")));
}
