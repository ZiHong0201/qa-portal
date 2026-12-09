import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Nav } from "@/components/nav";
import { UiLangProvider } from "@/components/ui-language";
import { getUiLang } from "@/lib/i18n.server";
import { brandMetadata } from "@/lib/brand";
import { viewerBrand } from "@/lib/brand.server";
import { viewerHome } from "@/lib/front-door.server";

// In the brand of the parent's children's centre.
export async function generateMetadata(): Promise<Metadata> {
  return brandMetadata(await viewerBrand());
}

/**
 * A parent's side of the portal: their children's progress, read-only. The
 * proxy keeps everyone else out; checked here too, since a page must never
 * rely on the proxy alone.
 */
export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  const [session, lang] = await Promise.all([auth(), getUiLang()]);
  if (session?.user.role !== "PARENT") redirect(await viewerHome());

  return (
    <UiLangProvider lang={lang}>
      <div className="min-h-screen bg-gray-50">
        <Nav />
        <div className="mx-auto max-w-4xl px-4 py-8">{children}</div>
      </div>
    </UiLangProvider>
  );
}
