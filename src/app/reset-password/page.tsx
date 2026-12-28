import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { AuthCard } from "@/components/auth-card";
import { ResetPasswordForm } from "@/components/password-forms";
import { type Brand, brandMetadata } from "@/lib/brand";
import { brandForCentreId, fallbackBrand } from "@/lib/brand.server";
import { isPaymentHost } from "@/lib/fees";
import { getUiLang } from "@/lib/i18n.server";
import { checkResetToken, resetTokenOwner } from "@/lib/password.server";
import { authText } from "@/lib/text/auth";

type Props = { searchParams: Promise<{ token?: string }> };

/** The centre's brand of whoever the link was sent to; null for staff and dead links. */
async function ownersBrand(token: string): Promise<Brand | null> {
  const owner = await resetTokenOwner(token);
  const family = owner?.role === "STUDENT" || owner?.role === "PARENT";
  return family ? brandForCentreId(owner.centreId) : null;
}

// The token is in this page's address; no link out of it may carry it along.
// The icon and name are the account's own centre's, as on /welcome: the email
// may open in a browser that has never been through a front door.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const brand = (await ownersBrand((await searchParams).token ?? "")) ?? (await fallbackBrand());
  return { ...brandMetadata(brand), referrer: "no-referrer" };
}

/** Opened from the link in a "forgot password" email. */
export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token = "" } = await searchParams;
  const [state, brand] = await Promise.all([checkResetToken(token), ownersBrand(token)]);
  // A link sent from the payment site opens there, and stays in English.
  const onPaymentSite = isPaymentHost((await headers()).get("host"));
  const lang = onPaymentSite ? "en" : await getUiLang();
  const t = authText[lang];

  return (
    <AuthCard title={t.resetTitle} showLanguage={!onPaymentSite}>
      {state === "ok" ? (
        <ResetPasswordForm token={token} lang={lang} loginHref={onPaymentSite ? undefined : brand?.loginPath} />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {t.linkWhy[state]}
          </p>
          <Link href="/forgot-password" className="text-center text-sm font-medium text-sky-700 hover:underline">
            {t.askNewLink}
          </Link>
        </div>
      )}
    </AuthCard>
  );
}
