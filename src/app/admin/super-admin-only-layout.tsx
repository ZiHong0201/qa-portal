import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth } from "@/auth";
import { isSuperAdmin } from "@/lib/permissions";

/**
 * Guards a section of /admin that only the super admin may enter: the parts
 * that change every centre at once (master data, the reset). A centre's admin
 * lands back on /admin, as a teacher does at an admin-only section. The
 * section's actions check again with requireSuperAdmin.
 */
export default async function SuperAdminOnlyLayout({ children }: { children: ReactNode }) {
  if (!(await isSuperAdmin(await auth()))) redirect("/admin");
  return <>{children}</>;
}
