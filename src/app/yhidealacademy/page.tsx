import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isStaff } from "@/lib/permissions";
import { BRANDS } from "@/lib/brand";
import { LoginScreen } from "@/app/login/login-screen";

const brand = BRANDS.yhideal;

export const metadata: Metadata = { title: brand.title, appleWebApp: { title: brand.name } };

// exercise-portal.app/yhidealacademy: the address given to YH Ideal's
// students. The login page in the centre's brand, whose "request one" asks no
// centre question. (/yhideal, its first address, redirects here: next.config.)
export default async function YhIdealAcademyPage() {
  const session = await auth();
  if (session) redirect(isStaff(session) ? "/admin" : "/dashboard");
  return <LoginScreen callbackUrl="/" requestHref="/yhidealacademy/request-account" brand={brand} />;
}
