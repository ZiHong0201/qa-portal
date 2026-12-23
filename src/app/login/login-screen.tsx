import { headers } from "next/headers";
import Link from "next/link";
import { LoginForm } from "./login-form";
import { PAYMENT_SITE_NAME, isPaymentHost } from "@/lib/fees";
import { InteractiveBackdrop } from "@/components/interactive-background";
import { BrandAvatar } from "@/components/brand-avatar";
import { LanguageToggle } from "@/components/ui-language";
import { getUiLang } from "@/lib/i18n.server";
import { authText } from "@/lib/text/auth";
import { BRANDS } from "@/lib/brand";
import { getLoginPageContent } from "@/lib/announcements.server";
import { LoginAnnouncements } from "@/components/login-announcements";
import { LoginImages } from "@/components/login-images";
import { MrTanShell } from "@/app/mrtan/mrtan-shell";

/**
 * Mr Tan's login page, at /mrtan, its staff login at /mrtan/admin, and the
 * payment site's at /login. Mr Tan's two use MrTanShell, the same split
 * layout as YH Ideal's (YhShell); the payment site keeps the bubbles below.
 */
export async function LoginScreen({
  callbackUrl,
  requestHref = "/mrtan/request-account",
  staff = false,
}: {
  callbackUrl: string;
  requestHref?: string;
  /** The staff login: in English, and no "request an account". */
  staff?: boolean;
}) {
  const brand = BRANDS.mrtan;
  // The payment site shares this login; it says which site it is signing in to.
  const onPaymentSite = isPaymentHost((await headers()).get("host"));
  // The payment site is the admin's alone and stays in English.
  const lang = onPaymentSite || staff ? "en" : await getUiLang();
  const t = authText[lang];
  // Students' notices only: the staff and payment logins stay as they are.
  const { notices, images } =
    onPaymentSite || staff ? { notices: [], images: [] } : await getLoginPageContent("mrtan");
  const hasImages = images.length > 0;

  if (!onPaymentSite) {
    return (
      <MrTanShell
        lang={lang}
        heading={t.logIn}
        intro={staff ? "Staff login, for admins and teachers." : t.loginTagline}
        showLanguage={!staff}
        images={images}
      >
        <LoginAnnouncements announcements={notices} title={t.announcement} className="mb-5" />
        <LoginForm callbackUrl={callbackUrl} lang={lang} />
        {!staff && (
          <p className="mt-5 text-center text-sm text-slate-600">
            {t.noAccount}{" "}
            <Link href={requestHref} className="font-medium text-sky-700 hover:underline">
              {t.requestOne}
            </Link>
          </p>
        )}
      </MrTanShell>
    );
  }

  return (
    // Pinned to the viewport: h-dvh with overflow-hidden, so there is nothing
    // to scroll and a drag on the background only moves the bubbles.
    // overscroll-none kills the rubber-band bounce and pull-to-refresh, and
    // select-none stops a drag turning into a text selection.
    //
    // Because nothing scrolls, the page must always fit. On a short screen
    // (a phone held sideways) the "short" variants drop the portrait and shrink
    // the type so the form and its button stay on screen.
    <main className="relative flex h-dvh flex-col items-center justify-center overflow-hidden overscroll-none px-4 py-10 short:py-4 touch-manipulation select-none">
      <InteractiveBackdrop />
      {!onPaymentSite && !staff && <LanguageToggle className="absolute top-4 right-4 z-10" />}

      {/* With an image, a row on a wide screen: the image at the side, the
          form beside it. Below that the image moves above the form, smaller,
          and takes the portrait's place so the page still fits. */}
      <div className="flex w-full max-w-sm items-center justify-center gap-12 lg:max-w-5xl">
      {hasImages && (
        <LoginImages images={images} className="hidden w-[28rem] shrink-0 lg:flex" imgClassName="max-h-[75dvh]" />
      )}
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center short:mb-2">
          {hasImages && (
            <LoginImages images={images} className="mb-2 w-full short:hidden lg:hidden" imgClassName="max-h-[22dvh]" />
          )}
          <div className={`short:hidden ${hasImages ? "hidden lg:block" : ""}`}>
            <BrandAvatar brand={brand} size={80} />
          </div>
          <h1 className="mt-2 bg-gradient-to-r from-sky-600 via-indigo-600 to-violet-600 bg-clip-text text-3xl font-bold text-transparent short:mt-0">
            {onPaymentSite ? PAYMENT_SITE_NAME : brand.portalName[lang]}
          </h1>
          <p className="mt-1 text-sm text-slate-600 short:hidden">
            {onPaymentSite ? "Admin login, for tuition fees." : staff ? "Staff login, for admins and teachers." : t.loginTagline}
          </p>
        </div>

        <LoginAnnouncements announcements={notices} title={t.announcement} className="mb-4 short:mb-2" />

        <div className="rounded-2xl border border-white/70 bg-white/70 p-6 shadow-xl backdrop-blur-md select-text short:p-4">
          <LoginForm callbackUrl={callbackUrl} lang={lang} />
          {/* Student accounts only - the payment site's login is for the admin. */}
          {!onPaymentSite && !staff && (
            <p className="mt-4 text-center text-sm text-slate-600 short:mt-2">
              {t.noAccount}{" "}
              <Link href={requestHref} className="font-medium text-sky-700 hover:underline">
                {t.requestOne}
              </Link>
            </p>
          )}
        </div>
      </div>
      </div>

    </main>
  );
}
