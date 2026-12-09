import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isStaff } from "@/lib/permissions";
import { isPaymentHost } from "@/lib/fees";
import { LoginScreen } from "@/app/login/login-screen";

// exercise-portal.app/mrtan/admin: EC's staff login. Which students and
// centre an account then sees is decided by the account, not by this address -
// an admin of another centre signing in here still sees only their own.
export default async function MrTanAdminPage() {
  if (isPaymentHost((await headers()).get("host"))) redirect("/login");
  const session = await auth();
  if (session) redirect(isStaff(session) ? "/admin" : "/dashboard");
  return <LoginScreen callbackUrl="/admin" staff />;
}
