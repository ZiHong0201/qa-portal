import type { Metadata } from "next";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import { guardFeesPage } from "./guard";
import { SubmitButton } from "@/components/submit-button";
import { PAYMENT_SITE_NAME, portalHref } from "@/lib/fees";

export const metadata: Metadata = {
  title: PAYMENT_SITE_NAME,
  description: "Tuition fee receipts",
};

const NAV = [
  { href: "/payment", label: "Receipts" },
  { href: "/payment/receipts/new", label: "New receipt" },
  { href: "/payment/subjects", label: "Subjects" },
  { href: "/payment/prices", label: "Prices" },
];

/**
 * YH-ideal-payment: tuition fee receipts. It runs on the same app and database
 * as the exercise portal but shares nothing with it - receipts are for a typed
 * name and email, and its subjects are its own. YH Ideal Academy's admins and
 * the super admin only - the proxy turns away everyone but admins before this
 * renders; this backstop also turns away another centre's admins.
 */
export default async function PaymentLayout({ children }: { children: React.ReactNode }) {
  await guardFeesPage();
  const session = (await auth())!;

  return (
    <div className="min-h-screen bg-stone-50 print:bg-white">
      <header className="border-b border-teal-900/10 bg-teal-800 text-white print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/payment" className="text-lg font-bold tracking-tight">
            {PAYMENT_SITE_NAME}
          </Link>
          <nav className="flex flex-wrap gap-1 text-sm">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-md px-2.5 py-1 hover:bg-teal-700">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <a href={portalHref("/admin")} className="text-teal-100 hover:text-white hover:underline">
              Exercise portal &#8599;
            </a>
            <Link href="/account" className="text-teal-200 hover:text-white hover:underline" title="Change password">
              {session.user.name}
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <SubmitButton pendingText="Logging out…" className="rounded-md border border-teal-500 px-2.5 py-1 hover:bg-teal-700">
                Log out
              </SubmitButton>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
