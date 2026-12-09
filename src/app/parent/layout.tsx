import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { shellText } from "@/lib/text/shell";
import { SubmitButton } from "@/components/submit-button";
import { Nav } from "@/components/nav";
import { InstallBanner } from "@/components/pwa";
import { UiLangProvider } from "@/components/ui-language";
import { getUiLang } from "@/lib/i18n.server";
import { brandMetadata, type BrandKey } from "@/lib/brand";
import { viewerBrand } from "@/lib/brand.server";
import { viewerHome } from "@/lib/front-door.server";
import { parentText } from "@/lib/text/parent";
import { ParentTabBar } from "./tab-bar";

// In the brand of the parent's children's centre.
export async function generateMetadata(): Promise<Metadata> {
  return brandMetadata(await viewerBrand());
}

// The pages' accent colours, in the centre's brand: --pa for buttons, bars and
// ticks, --pa-soft behind icons, --pa-ink for headings.
const ACCENTS: Record<BrandKey, React.CSSProperties> = {
  mrtan: { "--pa": "#0284c7", "--pa-soft": "#e0f2fe", "--pa-ink": "#0c4a6e" } as React.CSSProperties,
  yhideal: { "--pa": "#1B2B4B", "--pa-soft": "#E8EBF0", "--pa-ink": "#1B2B4B" } as React.CSSProperties,
};

/**
 * A parent's side of the portal: their children's progress, read-only. The
 * proxy keeps everyone else out; checked here too, since a page must never
 * rely on the proxy alone.
 */
export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  const [session, lang, brand] = await Promise.all([auth(), getUiLang(), viewerBrand()]);
  if (session?.user.role !== "PARENT") redirect(await viewerHome());
  const t = parentText[lang];

  // Staff removed the account while it was logged in (the family left): the
  // session cookie outlives it, so say so and offer only the way out.
  if (!(await prisma.user.count({ where: { id: session.user.id } }))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6" style={ACCENTS[brand.key]}>
        <div className="max-w-sm rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-black/5">
          <p className="text-gray-700">{t.accountRemoved}</p>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: brand.signedOutHome });
            }}
            className="mt-4"
          >
            <SubmitButton
              pendingText={shellText[lang].loggingOut}
              className="rounded-xl bg-(--pa) px-4 py-2 font-semibold text-white"
            >
              {shellText[lang].logOut}
            </SubmitButton>
          </form>
        </div>
      </div>
    );
  }

  return (
    <UiLangProvider lang={lang}>
      <div className="min-h-screen bg-slate-50" style={ACCENTS[brand.key]}>
        <Nav />
        {/* Bottom padding on a phone keeps the last card clear of the tab bar. */}
        <div className="mx-auto max-w-2xl px-4 pt-6 pb-28 sm:py-8">
          <InstallBanner icon={brand.icons.apple} title={t.installTitle} />
          {children}
        </div>
        <ParentTabBar
          tabs={[
            { href: "/parent", label: t.tabChildren, icon: "children" },
            { href: "/parent/fees", label: t.tabFees, icon: "fees" },
            { href: "/account", label: t.tabAccount, icon: "account" },
          ]}
        />
      </div>
    </UiLangProvider>
  );
}
