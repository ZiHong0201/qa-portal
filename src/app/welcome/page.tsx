import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { WelcomeForm } from "@/components/password-forms";
import { YhShell } from "@/app/yhidealacademy/yh-shell";
import { brandMetadata } from "@/lib/brand";
import { brandForCentreId, fallbackBrand } from "@/lib/brand.server";
import { getUiLang } from "@/lib/i18n.server";
import { checkResetToken, resetTokenOwner } from "@/lib/password.server";
import { authText } from "@/lib/text/auth";

type Props = { searchParams: Promise<{ token?: string }> };

async function brandFor(token: string) {
  const owner = await resetTokenOwner(token);
  return { owner, brand: owner ? await brandForCentreId(owner.centreId) : await fallbackBrand() };
}

// The token is in this page's address; no link out of it may carry it to
// another site. "same-origin" rather than "no-referrer", which can send the
// form's Origin as "null" and have its server action refused.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { brand } = await brandFor((await searchParams).token ?? "");
  return { ...brandMetadata(brand), referrer: "same-origin" };
}

/**
 * Opened from the email a student gets once their account request is
 * approved: they choose their first password here, in their centre's look -
 * YH Ideal's own split page, or Mr Tan's card.
 */
export default async function WelcomePage({ searchParams }: Props) {
  const { token = "" } = await searchParams;
  const [state, { owner, brand }, lang] = await Promise.all([checkResetToken(token), brandFor(token), getUiLang()]);
  const t = authText[lang];

  const body =
    state === "ok" && owner ? (
      <WelcomeForm
        token={token}
        email={owner.email}
        lang={lang}
        loginHref={brand.loginPath}
        theme={brand.key}
        askName={owner.role === "PARENT" ? owner.name : undefined}
      />
    ) : (
      <div className="flex flex-col gap-4">
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {t.linkWhy[state === "ok" ? "invalid" : state]}
        </p>
        <Link href="/forgot-password" className="text-center text-sm font-medium text-sky-700 hover:underline">
          {t.askNewLink}
        </Link>
      </div>
    );
  const intro =
    state === "ok" && owner
      ? (owner.role === "PARENT" ? t.welcomeIntroParent : t.welcomeIntro)(owner.name)
      : undefined;

  if (brand.key === "yhideal") {
    return (
      <YhShell lang={lang} heading={t.welcomeTitle} intro={intro}>
        {body}
      </YhShell>
    );
  }
  return (
    <AuthCard title={t.welcomeTitle}>
      {intro && <p className="mb-4 text-sm text-slate-600">{intro}</p>}
      {body}
    </AuthCard>
  );
}
