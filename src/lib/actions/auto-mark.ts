"use server";

import { revalidatePath } from "next/cache";
import { classSubmissionWhere, reviewClasses } from "@/app/admin/review/classes.server";
import { autoMarkBatch, type BatchResult } from "@/lib/auto-mark.server";
import { requireSuperAdmin, visibleCentreIds, studentsIn } from "@/lib/permissions";

/**
 * Marks the next few waiting answers with Claude: every class, or the one
 * picked on the marking page. The page calls this until none are left, so no
 * single request runs long and the count moves as it goes.
 *
 * The super admin only: every answer uses the owner's own API credits.
 */
export async function markWithClaude(classKey: string | null): Promise<BatchResult> {
  const session = await requireSuperAdmin();
  const centres = await visibleCentreIds(session);
  const student = studentsIn(centres);
  const chosen = typeof classKey === "string" ? (await reviewClasses(centres)).find((c) => c.key === classKey) : null;
  // A class that has gone from the list has nothing waiting.
  if (typeof classKey === "string" && !chosen) return { marked: 0, left: 0, remaining: 0, cost: 0 };

  const result = await autoMarkBatch(session, { AND: [{ student }, chosen ? classSubmissionWhere(chosen) : {}] });
  if (result.marked + result.left > 0) {
    revalidatePath("/admin/review");
    revalidatePath("/dashboard", "layout");
  }
  return result;
}
