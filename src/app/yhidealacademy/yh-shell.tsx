import { Nunito, ZCOOL_QingKe_HuangYou } from "next/font/google";
import { BrandLogo } from "@/components/brand-avatar";
import { LanguageToggle } from "@/components/ui-language";
import { BRANDS } from "@/lib/brand";
import type { UiLang } from "@/lib/i18n";
import { shellText } from "@/lib/text/shell";

// YH Ideal's own front door, made to look like yhidealacademy.com rather than
// Mr Tan's bubbles: its slate-blue (#5168A6), a chunky display face for the
// name and headings, a rounded body face, white cards with soft blue shadows,
// pill buttons, and the curved edge its hero section ends on. The site's own
// fonts are commercial Chinese ones; these are the nearest free faces. They
// cover Latin only, so Chinese falls back to the system font. Loaded here
// alone, so no other page pays for them.
const display = ZCOOL_QingKe_HuangYou({ weight: "400", subsets: ["latin"], variable: "--font-yh-display" });
const body = Nunito({ subsets: ["latin"], variable: "--font-yh-body" });

const brand = BRANDS.yhideal;

/**
 * A split panel: the brand on slate-blue at the left, the page's form on a
 * white card at the right. On a phone the panel becomes a band across the top,
 * curving into the form below it.
 */
export function YhShell({
  lang,
  heading,
  intro,
  children,
}: {
  lang: UiLang;
  heading: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <main
      className={`${display.variable} ${body.variable} relative flex min-h-dvh flex-col bg-[#F4F6FB] font-[family-name:var(--font-yh-body)] md:flex-row`}
    >
      <aside className="relative bg-[#5168A6] px-6 pt-6 pb-14 text-white md:flex md:w-[44%] md:max-w-2xl md:flex-col md:justify-center md:px-14 md:py-16">
        {/* Soft light circles, for the site's airy hero rather than a flat slab. */}
        {/* Clipped in their own layer rather than by the panel, so the curve
          below can overlap the panel's edge by a pixel: at a fractional width
          a hairline of blue would otherwise show past it. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="absolute -top-24 -left-20 h-72 w-72 rounded-full bg-white/10" />
          <span className="absolute -bottom-32 left-1/3 h-96 w-96 rounded-full bg-white/[0.07]" />
        </div>

        <div className="relative flex items-center justify-between md:block">
          <BrandLogo brand={brand} size={64} className="rounded-2xl shadow-lg ring-4 ring-white/25" />
          <div className="md:hidden">
            <LanguageToggle />
          </div>
        </div>

        <div className="relative mt-5 md:mt-10">
          <h1 className="font-[family-name:var(--font-yh-display)] text-4xl leading-tight tracking-wide md:text-6xl">
            {brand.name}
          </h1>
          <div className="mt-4 h-1 w-14 rounded-full bg-white/70" />
          <p className="mt-4 inline-block rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold tracking-wide">
            {brand.sub[lang]}
          </p>
        </div>

        {/* The curve the site's hero ends on: down the panel's right edge on
          a wide screen, along its bottom on a phone. */}
        <svg
          aria-hidden
          viewBox="0 0 100 1000"
          preserveAspectRatio="none"
          className="absolute top-0 -right-px hidden h-full w-16 md:block"
        >
          <path d="M100 0 L58 0 C0 260 110 620 42 1000 L100 1000 Z" fill="#F4F6FB" />
        </svg>
        <svg
          aria-hidden
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          className="absolute right-0 -bottom-px left-0 h-10 w-full md:hidden"
        >
          <path d="M0 100 L0 62 C280 0 640 112 1000 40 L1000 100 Z" fill="#F4F6FB" />
        </svg>
      </aside>

      <section className="relative flex flex-1 flex-col items-center justify-center px-4 pt-2 pb-8 md:px-10 md:py-12">
        <div className="absolute top-5 right-5 hidden md:block">
          <LanguageToggle />
        </div>
        <div className="w-full max-w-sm">
          <h2 className="font-[family-name:var(--font-yh-display)] text-3xl tracking-wide text-[#5168A6] md:text-4xl">
            {heading}
          </h2>
          {intro && <p className="mt-1 text-sm text-slate-600">{intro}</p>}
          <div className="mt-5 rounded-3xl border border-[#E3E8F4] bg-white p-6 shadow-[0_12px_32px_rgba(81,104,166,0.14)]">
            {children}
          </div>
          <p className="mt-6 text-center text-[11px] leading-snug text-slate-500">{shellText[lang].devDisclaimer}</p>
        </div>
      </section>
    </main>
  );
}
