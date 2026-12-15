import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { viewerHome } from "@/lib/front-door.server";
import { isPaymentHost } from "@/lib/fees";
import { getUiLang } from "@/lib/i18n.server";
import { authText } from "@/lib/text/auth";
import { BRANDS, brandMetadata } from "@/lib/brand";
import { FORM_THEMES } from "@/components/form-theme";
import { LoginForm } from "@/app/login/login-form";
import { YhShell } from "./yh-shell";
import { getLoginPageContent } from "@/lib/announcements.server";
import { LoginAnnouncements } from "@/components/login-announcements";

export const metadata: Metadata = brandMetadata(BRANDS.yhideal);

// exercise-portal.app/yhidealacademy: the address given to YH Ideal's
// students, with its own login page in the academy's look (see YhShell);
// "request one" asks no centre question. (/yhideal, its first address,
// redirects here: next.config.)
export default async function YhIdealAcademyPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  if (isPaymentHost((await headers()).get("host"))) redirect("/login");
  const session = await auth();
  if (session) redirect(await viewerHome());
  const { callbackUrl } = await searchParams;
  const lang = await getUiLang();
  const t = authText[lang];
  const { notices, images } = await getLoginPageContent("yhidealacademy");
  return (
    <YhShell lang={lang} heading={t.logIn} intro={t.loginTagline} images={images}>
      <LoginAnnouncements announcements={notices} title={t.announcement} className="mb-5" />
      <LoginForm callbackUrl={callbackUrl || "/"} lang={lang} theme="yhideal" />
      <p className="mt-5 text-center text-sm text-slate-600">
        {t.noAccount}{" "}
        <Link href="/yhidealacademy/request-account" className={FORM_THEMES.yhideal.link}>
          {t.requestOne}
        </Link>
      </p>
    </YhShell>
  );
}
