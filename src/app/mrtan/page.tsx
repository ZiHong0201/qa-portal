import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isStaff } from "@/lib/permissions";
import { isPaymentHost } from "@/lib/fees";
import { LoginScreen } from "@/app/login/login-screen";

// exercise-portal.app/mrtan: the front door for EC's students (lib/front-door.ts)
// and the login staff use: Mr Tan's login page, whose "request one" fills in
// EC rather than asking which centre.
export default async function MrTanPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  if (isPaymentHost((await headers()).get("host"))) redirect("/login");
  const session = await auth();
  if (session) redirect(isStaff(session) ? "/admin" : "/dashboard");
  const { callbackUrl } = await searchParams;
  return <LoginScreen callbackUrl={callbackUrl || "/"} requestHref="/mrtan/request-account" />;
}
