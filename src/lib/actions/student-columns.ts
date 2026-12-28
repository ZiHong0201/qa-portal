"use server";

import { cookies } from "next/headers";
import { HIDDEN_COLUMNS_COOKIE, parseHiddenColumns } from "@/lib/student-columns";

/**
 * Remembers which columns of the students list are unticked. A cookie rather
 * than a column on the account, so a phone can show fewer than a computer; it
 * lasts a year on that device. It is only how that browser draws the page, so
 * there is nobody to check.
 */
export async function setHiddenStudentColumns(hidden: string): Promise<void> {
  (await cookies()).set(HIDDEN_COLUMNS_COOKIE, parseHiddenColumns(String(hidden)).join("."), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
