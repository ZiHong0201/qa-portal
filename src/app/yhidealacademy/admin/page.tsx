import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isStaff } from "@/lib/permissions";
import { isPaymentHost } from "@/lib/fees";
import { BRANDS, brandMetadata } from "@/lib/brand";
import { LoginForm } from "@/app/login/login-form";
import { YhShell } from "../yh-shell";

export const metadata: Metadata = brandMetadata(BRANDS.yhideal);

// exercise-portal.app/yhidealacademy/admin: YH Ideal Academy's staff login, in
// the academy's look. Which students and centre an account then sees is
// decided by the account, not by this address. Staff pages are in English.
export default async function YhIdealAcademyAdminPage() {
  if (isPaymentHost((await headers()).get("host"))) redirect("/login");
  const session = await auth();
  if (session) redirect(isStaff(session) ? "/admin" : "/dashboard");
  return (
    <YhShell lang="en" heading="Staff login" intro="For YH Ideal Academy's admins and teachers.">
      <LoginForm callbackUrl="/admin" lang="en" theme="yhideal" />
    </YhShell>
  );
}
