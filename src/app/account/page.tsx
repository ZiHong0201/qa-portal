import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { isPaymentHost } from "@/lib/fees";
import { getUiLang } from "@/lib/i18n.server";
import { prisma } from "@/lib/prisma";
import { authText } from "@/lib/text/auth";
import { shellText } from "@/lib/text/shell";
import { brandMetadata } from "@/lib/brand";
import { viewerBrand } from "@/lib/brand.server";
import { keepToOwnAddress, viewerHome } from "@/lib/front-door.server";
import { AuthCard } from "@/components/auth-card";
import { ChangePasswordForm } from "@/components/password-forms";
import { NameForm } from "./name-form";
import { SubmitButton } from "@/components/submit-button";

// The tab title and icon in the viewer's brand, as on the dashboard.
export async function generateMetadata(): Promise<Metadata> {
  return brandMetadata(await viewerBrand());
}

/**
 * Anyone logged in - student, teacher, admin or parent - changes their own
 * password here, and a parent the name we address them by. It is also where an account on a password someone else chose (the
 * approval email's, or one staff typed in) is sent on login, by the dashboard
 * and admin layouts, to set its own before going anywhere else.
 */
export default async function AccountPage() {
  const session = await auth();
  if (!session) redirect("/login?callbackUrl=/account");
  await keepToOwnAddress();

  const onPaymentSite = isPaymentHost((await headers()).get("host"));
  const back = onPaymentSite ? "/payment" : await viewerHome();
  // Staff use this page too; it follows the toggle on it, except on the
  // payment site, which stays in English.
  const lang = onPaymentSite ? "en" : await getUiLang();
  const t = authText[lang];
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { mustChangePassword: true, name: true } });
  const firstLogin = !!me?.mustChangePassword;
  const isParent = session.user.role === "PARENT" && !firstLogin;
  // Logging out from here lands where the nav bar's log-out would.
  const signedOutHome = (await viewerBrand()).signedOutHome;

  return (
    <AuthCard
      title={firstLogin ? t.firstLoginTitle : isParent ? t.myAccountTitle : t.changePasswordTitle}
      showLanguage={!onPaymentSite}
    >
      {firstLogin && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {t.firstLoginHelp}
        </p>
      )}
      <p className="mb-4 text-sm text-slate-600">
        {t.loggedInAs}<span className="font-medium text-slate-800">{me?.name ?? session.user.name}</span>
        {session.user.email && t.withEmail(session.user.email)}
        {t.fullStop}
      </p>
      {isParent && (
        <>
          <NameForm name={me?.name ?? ""} lang={lang} />
          <h2 className="mb-3 mt-6 border-t border-slate-200 pt-5 text-base font-bold text-slate-800">
            {t.changePasswordTitle}
          </h2>
        </>
      )}
      <ChangePasswordForm lang={lang} firstLogin={firstLogin} />
      {firstLogin ? (
        // Nowhere to go back to until the password is theirs: only out.
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: signedOutHome });
          }}
          className="mt-4 text-center"
        >
          <SubmitButton
            pendingText={shellText[lang].loggingOut}
            className="text-sm font-medium text-sky-700 hover:underline"
          >
            {shellText[lang].logOut}
          </SubmitButton>
        </form>
      ) : (
        <Link href={back} className="mt-4 block text-center text-sm font-medium text-sky-700 hover:underline">
          {t.back}
        </Link>
      )}
    </AuthCard>
  );
}
