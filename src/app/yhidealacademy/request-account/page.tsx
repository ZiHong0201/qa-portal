import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { RequestAccountForm } from "@/components/password-forms";
import { isPaymentHost } from "@/lib/fees";
import { getUiLang } from "@/lib/i18n.server";
import { authText } from "@/lib/text/auth";
import { centreForLink, getCentres } from "@/lib/centres";
import { getGradeNames } from "@/lib/grades";
import { BRANDS, brandMetadata } from "@/lib/brand";
import { YhShell } from "../yh-shell";

export const metadata: Metadata = brandMetadata(BRANDS.yhideal);

// The request page for YH Ideal's students, in the same frame as their login
// page: the centre is filled in for them. Should the centre have been renamed
// out from under lib/brand.ts, it falls back to asking, rather than sending a
// request with no centre.
export default async function YhIdealAcademyRequestAccountPage() {
  if (isPaymentHost((await headers()).get("host"))) redirect("/login");
  const lang = await getUiLang();
  const grades = await getGradeNames();
  const centre = await centreForLink("yhidealacademy");
  return (
    <YhShell lang={lang} heading={authText[lang].requestTitle}>
      <RequestAccountForm
        lang={lang}
        centres={centre ? [centre] : await getCentres()}
        centre={centre ?? undefined}
        grades={grades}
        loginHref="/yhidealacademy"
        theme="yhideal"
      />
    </YhShell>
  );
}
