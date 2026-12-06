import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { RequestAccountForm } from "@/components/password-forms";
import { isPaymentHost } from "@/lib/fees";
import { getUiLang } from "@/lib/i18n.server";
import { authText } from "@/lib/text/auth";
import { centreForLink, getCentres } from "@/lib/centres";
import { BRANDS } from "@/lib/brand";

export const metadata: Metadata = { title: BRANDS.yhideal.title, appleWebApp: { title: BRANDS.yhideal.name } };

// The request page for YH Ideal's students: the centre is filled in for them.
// Should the centre have been renamed out from under lib/brand.ts, it falls
// back to asking, rather than sending a request with no centre.
export default async function YhIdealAcademyRequestAccountPage() {
  if (isPaymentHost((await headers()).get("host"))) redirect("/request-account");
  const lang = await getUiLang();
  const centre = await centreForLink("yhidealacademy");
  return (
    <AuthCard title={authText[lang].requestTitle}>
      <RequestAccountForm
        lang={lang}
        centres={centre ? [centre] : await getCentres()}
        centre={centre ?? undefined}
        loginHref="/yhidealacademy"
      />
    </AuthCard>
  );
}
