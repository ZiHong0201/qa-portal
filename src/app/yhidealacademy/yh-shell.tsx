import { Nunito, ZCOOL_QingKe_HuangYou } from "next/font/google";
import { LanguageToggle } from "@/components/ui-language";
import { BRANDS, brandWordmark } from "@/lib/brand";
import { CHRISTMAS_2026, inSeason } from "@/lib/seasons";
import type { UiLang } from "@/lib/i18n";
import { LoginImages } from "@/components/login-images";
import type { LivePopupAd } from "@/lib/announcements.server";

// YH Ideal's own front door, made to look like yhidealacademy.com rather than
// Mr Tan's bubbles, in the navy (#1B2B4B) and silver (#C3CAD5) of the centre's
// logo: a chunky display face for headings, a rounded body face, white cards
// with soft navy shadows, pill buttons, and the curved edge the site's hero
// section ends on. The site's own fonts are commercial Chinese ones; these are
// the nearest free faces. They cover Latin only, so Chinese falls back to the
// system font. Loaded here alone, so no other page pays for them.
const display = ZCOOL_QingKe_HuangYou({ weight: "400", subsets: ["latin"], variable: "--font-yh-display" });
const body = Nunito({ subsets: ["latin"], variable: "--font-yh-body" });

const brand = BRANDS.yhideal;

// Faint snow on the navy side over Christmas (lib/seasons): two offset grids
// of dots, so it reads as scattered rather than ruled.
const SNOW = {
  backgroundImage:
    "radial-gradient(circle, rgba(255,255,255,.5) 1.2px, transparent 1.6px), radial-gradient(circle, rgba(255,255,255,.3) 1px, transparent 1.4px)",
  backgroundSize: "46px 46px, 29px 29px",
  backgroundPosition: "0 0, 13px 19px",
};

/**
 * A split page: the centre's whole logo on white at the left, on the ground
 * it was drawn for, and the page's form on a white card over navy at the
 * right. On a phone the logo becomes a band across the top, curving into the
 * form below it.
 */
export function YhShell({
  lang,
  heading,
  intro,
  images = [],
  children,
}: {
  lang: UiLang;
  heading: string;
  intro?: string;
  /** The login page's images (lib/announcements.server): to the right of the form on a wide screen, above it otherwise. */
  images?: LivePopupAd[];
  children: React.ReactNode;
}) {
  const wordmark = brandWordmark(brand);
  const christmas = inSeason(CHRISTMAS_2026);
  return (
    <main
      className={`${display.variable} ${body.variable} relative flex min-h-dvh flex-col bg-[#1B2B4B] font-[family-name:var(--font-yh-body)] md:flex-row`}
    >
      <aside className="relative flex flex-col items-center bg-white px-6 pt-16 pb-16 text-center md:w-[46%] md:max-w-2xl md:justify-center md:px-14 md:py-16">
        {/* Faint navy circles, for the site's airy hero rather than a flat
          slab. Clipped in their own layer rather than by the panel, so the
          curve can overlap the panel's edge by a pixel: at a fractional width
          a hairline of white would otherwise show past it. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="absolute -top-24 -left-20 h-72 w-72 rounded-full bg-[#1B2B4B]/[0.04]" />
          <span className="absolute -bottom-32 left-1/3 h-96 w-96 rounded-full bg-[#1B2B4B]/[0.035]" />
        </div>

        <div className="absolute top-4 right-4 md:hidden">
          <LanguageToggle />
        </div>

        {/* The logo says the centre's name, so it is the page's main heading.
          Multiplied onto the panel so its white melts into the faint circles
          behind it rather than showing as a box. */}
        <h1 className="relative w-full max-w-[17rem] md:max-w-md">
          {wordmark ? (
            // eslint-disable-next-line @next/next/no-img-element -- a static file; next/image would ask the server to resize it
            <img src={wordmark} alt={brand.name} width={880} height={431} className="h-auto w-full mix-blend-multiply" />
          ) : (
            brand.name
          )}
        </h1>
        <div className="relative mt-5 h-1 w-12 rounded-full bg-gradient-to-r from-[#9AA3B2] to-[#E6E9EE] md:mt-8" />
        <p className="relative mt-3 inline-block rounded-full border border-[#C3CAD5] px-4 py-1.5 text-sm font-semibold tracking-wide text-[#1B2B4B]">
          {brand.sub[lang]}
        </p>

        {/* The curve the site's hero ends on: down the panel's right edge on
          a wide screen, along its bottom on a phone, in the navy beyond it. */}
        <svg
          aria-hidden
          viewBox="0 0 100 1000"
          preserveAspectRatio="none"
          className="absolute top-0 -right-px hidden h-full w-16 md:block"
        >
          <path d="M100 0 L58 0 C0 260 110 620 42 1000 L100 1000 Z" fill="#1B2B4B" />
        </svg>
        <svg
          aria-hidden
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          className="absolute right-0 -bottom-px left-0 h-10 w-full md:hidden"
        >
          <path d="M0 100 L0 62 C280 0 640 112 1000 40 L1000 100 Z" fill="#1B2B4B" />
        </svg>
      </aside>

      <section className="relative flex flex-1 flex-col items-center justify-center px-4 pt-4 pb-8 md:px-10 md:py-12">
        {christmas && <div aria-hidden className="pointer-events-none absolute inset-0" style={SNOW} />}
        <div className="absolute top-5 right-5 hidden md:block">
          <LanguageToggle />
        </div>
        <div className="relative flex w-full max-w-sm items-center justify-center gap-12 lg:max-w-4xl">
          <div className="w-full max-w-sm">
            {images.length > 0 && (
              <LoginImages images={images} className="mb-5 lg:hidden" imgClassName="max-h-[25dvh]" />
            )}
            <h2 className="font-[family-name:var(--font-yh-display)] text-3xl tracking-wide text-white md:text-4xl">
              {heading}
            </h2>
            {intro && <p className="mt-1 text-sm text-[#C3CAD5]">{intro}</p>}
            <div className="mt-5 rounded-3xl border border-white/10 bg-white p-6 shadow-[0_12px_32px_rgba(0,0,0,0.25)]">
              {children}
            </div>
          </div>
          {images.length > 0 && (
            <LoginImages images={images} className="hidden w-[26rem] shrink-0 lg:flex" imgClassName="max-h-[75dvh]" />
          )}
        </div>
      </section>
    </main>
  );
}
