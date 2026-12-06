import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { canUseFees } from "@/lib/permissions";
import { portalHref } from "@/lib/fees";

/**
 * Turns away anyone but YH Ideal Academy's admins and the super admin. Called
 * by the layout and by every page: Next renders a layout and its page side by
 * side, so a redirect in the layout alone would still send the page's
 * receipts along. Another centre's admin goes back to their own pages rather
 * than to a login they have already passed.
 */
export async function guardFeesPage(): Promise<void> {
  const session = await auth();
  if (!session || !(await canUseFees(session))) {
    redirect(session?.user.role === "ADMIN" ? portalHref("/admin") : "/login");
  }
}
