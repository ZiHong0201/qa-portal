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

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mr Tan – Exercise Portal",
  description: "Answer questions and earn credit.",
  // Declared at the root so the portal is installable for students and
  // admins alike. start_url is "/", which redirects by role, so each of them
  // opens the app on their own home page.
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Mr Tan", statusBarStyle: "default" },
  // Both listed explicitly: declaring an `icons` object at all stops Next
  // auto-emitting the link for a file-based src/app/icon.png, so the tab icon
  // has to be named here too or the browser falls back to nothing.
  icons: {
    icon: [{ url: "/icons/icon-192.png", type: "image/png" }],
    apple: "/icons/apple-touch-icon.png",
  },
};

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
