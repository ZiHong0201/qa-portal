import type { Metadata } from "next";
import type { UiLang } from "@/lib/i18n";
import { CHRISTMAS_2026, inSeason, type Season } from "@/lib/seasons";

// Who the portal says it is. Mr Tan's own students, and everyone without a
// centre, see Mr Tan; a centre listed here gets its own name and logo on its
// sign-up address (/yhidealacademy), in the nav, the tab title and the emails
// its students are sent. Free of server imports so client components can
// take a Brand as a prop; brand.server.ts works out which one applies.

export type BrandKey = "mrtan" | "yhideal";

export type Brand = {
  key: BrandKey;
  /** The nav bar's top line, and the logo's alt text. */
  name: string;
  /** The line under it in the nav bar. */
  sub: Record<UiLang, string>;
  /** The login page's heading and the phone menu's caption. */
  portalName: Record<UiLang, string>;
  /** The browser tab's title. */
  title: string;
  /** Email sender name and subject: "your <siteName> account". */
  siteName: string;
  /** Who the approval email says set the account up. */
  setUpBy: string;
  /** The login page in this brand: the approval email links to it. */
  loginPath: string;
  /** Where logging out lands. */
  signedOutHome: string;
  /** Square images: small for the phone menu, large for the login page. Null
   * draws a round badge of `initials` until a logo is supplied. */
  logo: { small: string; large: string } | null;
  /**
   * Holiday versions of the logo, each shown in place of `logo` for its
   * season only (lib/seasons). brandLogo() picks the one that applies.
   */
  seasonalLogos?: (Season & { small: string; large: string; wordmark?: string })[];
  /** The whole logo, name and all, for the brand's own login page (YhShell). */
  wordmark?: string;
  initials: string;
  /** The badge's colours, while there is no logo. */
  badge: string;
  /** The browser tab's icon, and the one a phone puts on its home screen. */
  icons: { tab: string; apple: string };
  /**
   * The app manifest: the name and icon Android (and Chrome on a computer)
   * gives the portal when a student adds it to their home screen.
   */
  manifest: string;
  /** The centre (by its name in master data) whose students see this brand. */
  centreName: string | null;
};

export const BRANDS: Record<BrandKey, Brand> = {
  mrtan: {
    key: "mrtan",
    name: "Mr Tan",
    sub: { en: "Exercise Portal", zh: "练习平台" },
    portalName: { en: "Mr Tan Exercise Portal", zh: "Mr Tan 练习平台" },
    title: "Mr Tan – Exercise Portal",
    siteName: "Mr Tan Exercise Portal",
    setUpBy: "Mr Tan",
    loginPath: "/mrtan",
    signedOutHome: "/mrtan",
    logo: { small: "/icons/icon-192.png", large: "/icons/icon-512.png" },
    initials: "MT",
    badge: "bg-gradient-to-br from-sky-600 to-indigo-600 text-white",
    icons: { tab: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
    manifest: "/manifest.webmanifest",
    centreName: null,
  },
  yhideal: {
    key: "yhideal",
    name: "YH Ideal Academy",
    sub: { en: "Exercise Portal", zh: "练习平台" },
    portalName: { en: "YH Ideal Academy", zh: "YH Ideal Academy" },
    title: "YH Ideal Academy – Exercise Portal",
    siteName: "YH Ideal Academy",
    setUpBy: "Your teacher",
    loginPath: "/yhidealacademy",
    signedOutHome: "/yhidealacademy",
    // The "YH" of the centre's logo: the small spots are too small for
    // "IDEAL ACADEMY" to read. Cut from assets/brands/ by
    // scripts/make-yhideal-logos.py, like the icons below.
    logo: { small: "/brands/yhideal-logo-small.png", large: "/brands/yhideal-logo-large.png" },
    // The Christmas logo the centre sent, for 24-26 Dec.
    seasonalLogos: [
      {
        ...CHRISTMAS_2026,
        small: "/brands/yhideal-logo-christmas-small.png",
        large: "/brands/yhideal-logo-christmas-large.png",
        wordmark: "/brands/yhideal-logo-full-christmas.webp",
      },
    ],
    wordmark: "/brands/yhideal-logo-full.webp",
    initials: "YH",
    // The logo's navy, for anywhere the initials are drawn as text.
    badge: "bg-[#1B2B4B] text-[#C3CAD5]",
    // The logo's "YH" on white, as is: tab, home screen and emails. Not
    // swapped for the holidays: phones keep the home-screen icon they were
    // given, and browsers hold on to a tab icon for days.
    icons: { tab: "/brands/yhideal-icon-192.png", apple: "/brands/yhideal-apple-touch-icon.png" },
    manifest: "/brands/yhideal.webmanifest",
    centreName: "YH Ideal Academy",
  },
};

/** The logo to draw right now: a holiday one while its season runs, else the usual. */
export function brandLogo(brand: Brand, now: number = Date.now()): { small: string; large: string } | null {
  return brand.seasonalLogos?.find((l) => inSeason(l, now)) ?? brand.logo;
}

/** The whole logo to draw right now, holiday or usual; null for a brand without one. */
export function brandWordmark(brand: Brand, now: number = Date.now()): string | null {
  return brand.seasonalLogos?.find((l) => inSeason(l, now))?.wordmark ?? brand.wordmark ?? null;
}

/**
 * A page's tab title, tab icon, and the name and icon it gets on a home
 * screen, in this brand. The manifest is what Android reads; the apple-*
 * tags are what an iPhone reads. Both must be set here: a page that inherits
 * the root layout's gets Mr Tan's face and name on the student's phone.
 */
export function brandMetadata(brand: Brand): Metadata {
  return {
    title: brand.title,
    manifest: brand.manifest,
    // Repeats the root layout's other two settings: metadata replaces this
    // object whole rather than merging it, so leaving them out dropped them.
    appleWebApp: { capable: true, title: brand.name, statusBarStyle: "default" },
    icons: { icon: [{ url: brand.icons.tab, type: "image/png" }], apple: brand.icons.apple },
  };
}

/** The brand for a student at the centre with this name; Mr Tan if none. */
export function brandForCentreName(name: string | null | undefined): Brand {
  const n = name?.trim().toLowerCase();
  return (n && Object.values(BRANDS).find((b) => b.centreName?.toLowerCase() === n)) || BRANDS.mrtan;
}

/**
 * Whether this brand's students get the intro tour of their home page
 * (components/intro-tour): YH Ideal's for now. Add a brand here to give its
 * students the tour too.
 */
export function hasIntroTour(brand: Brand): boolean {
  return brand.key === "yhideal";
}
