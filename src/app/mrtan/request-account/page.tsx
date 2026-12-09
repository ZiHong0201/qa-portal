import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { RequestAccountForm } from "@/components/password-forms";
import { isPaymentHost } from "@/lib/fees";
import { getUiLang } from "@/lib/i18n.server";
import { authText } from "@/lib/text/auth";
import { centreForLink, getCentres } from "@/lib/centres";
import { getGradeNames } from "@/lib/grades";

// The request page for EC's students: the centre is filled in for them.
// Should EC have been renamed out from under lib/front-door.ts, it falls back
// to asking, rather than sending a request with no centre.
export default async function MrTanRequestAccountPage() {
  if (isPaymentHost((await headers()).get("host"))) redirect("/login");
  const lang = await getUiLang();
  const grades = await getGradeNames();
  const centre = await centreForLink("mrtan");
  return (
    <AuthCard title={authText[lang].requestTitle}>
      <RequestAccountForm
        lang={lang}
        centres={centre ? [centre] : await getCentres()}
        centre={centre ?? undefined}
        grades={grades}
        loginHref="/mrtan"
      />
    </AuthCard>
  );
}
