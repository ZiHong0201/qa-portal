import type { UiLang } from "@/lib/i18n";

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
  initials: string;
  /** The badge's colours, while there is no logo. */
  badge: string;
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
    // Placeholder badge until the logo arrives: put it in public/brands/ and
    // point these at it.
    logo: null,
    initials: "YH",
    // yhidealacademy.com's slate-blue, on white.
    badge: "bg-white text-[#5168A6]",
    centreName: "YH Ideal Academy",
  },
};

/** The brand for a student at the centre with this name; Mr Tan if none. */
export function brandForCentreName(name: string | null | undefined): Brand {
  const n = name?.trim().toLowerCase();
  return (n && Object.values(BRANDS).find((b) => b.centreName?.toLowerCase() === n)) || BRANDS.mrtan;
}
