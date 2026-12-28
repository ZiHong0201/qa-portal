import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ServiceWorkerRegistrar } from "@/components/pwa";
import { LoggedOutGuard } from "@/components/log-out-form";
import { NavigationProgress } from "@/components/navigation-progress";
import { UpdateWatcher } from "@/components/update-watcher";
import { UiLangProvider } from "@/components/ui-language";
import { getUiLang } from "@/lib/i18n.server";
import { getTheme } from "@/lib/theme.server";
import { ThemeSync } from "@/components/theme-sync";
import { brandMetadata } from "@/lib/brand";
import { fallbackBrand } from "@/lib/brand.server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Declared at the root so the portal is installable for students and admins
// alike, from any page. The name and icon a phone gives it are the brand's:
// the viewer's own, or the one whose door this browser came through
// (fallbackBrand), so a page with no metadata of its own never hands a YH
// Ideal student Mr Tan's. Pages that know their brand better set their own.
export async function generateMetadata(): Promise<Metadata> {
  return {
    ...brandMetadata(await fallbackBrand()),
    description: "Answer questions and earn credit.",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [lang, theme] = await Promise.all([getUiLang(), getTheme()]);
  return (
    <html
      lang={lang === "zh" ? "zh-Hans" : "en"}
      // Day or Night, from the cookie: drawn right from the first byte.
      data-theme={theme}
      // The theme toggle changes this attribute in the browser.
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeSync theme={theme} />
        <ServiceWorkerRegistrar />
        <UpdateWatcher />
        <LoggedOutGuard />
        {/* Reads the search params, so it needs its own boundary or every
          page would wait on them. */}
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <UiLangProvider lang={lang}>{children}</UiLangProvider>
      </body>
    </html>
  );
}
