import { LanguageToggle } from "@/components/ui-language";
import { LoginImages } from "@/components/login-images";
import { SantaHat } from "@/components/santa-hat";
import { LoginBackdrop, LoginGarland } from "@/components/festive/backdrops";
import { BRANDS } from "@/lib/brand";
import { getLook } from "@/lib/seasons.server";
import type { UiLang } from "@/lib/i18n";
import type { LivePopupAd } from "@/lib/announcements.server";

const brand = BRANDS.mrtan;

/**
 * Mr Tan's front door, laid out like YH Ideal's (YhShell) in Mr Tan's own
 * sky-to-indigo: his portrait large on white at the left, the form on a white
 * card over the gradient at the right. On a phone the portrait becomes a band
 * across the top, curving into the form below it. The day's design
 * (lib/seasons) sits on the gradient; at Christmas the portrait wears a Santa hat too.
 */
export async function MrTanShell({
  lang,
  heading,
  intro,
  showLanguage = true,
  images = [],
  children,
}: {
  lang: UiLang;
  heading: string;
  intro?: string;
  /** The staff login stays in English, so it offers no language switch. */
  showLanguage?: boolean;
  /** The login page's images (lib/announcements.server). */
  images?: LivePopupAd[];
  children: React.ReactNode;
}) {
  const { logo } = brand;
  const look = await getLook();
  const christmas = look.key === "christmas";
  return (
    <main className="relative flex min-h-dvh flex-col bg-gradient-to-br from-sky-600 to-indigo-600 md:flex-row">
      <aside className="relative z-10 flex flex-col items-center bg-white px-6 pt-16 pb-16 text-center md:w-[46%] md:max-w-2xl md:justify-center md:px-14 md:py-16">
        {/* Faint circles, for an airy panel rather than a flat slab. Clipped
          in their own layer so the curve can overlap the panel's edge. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="absolute -top-24 -left-20 h-72 w-72 rounded-full bg-sky-500/[0.05]" />
          <span className="absolute -bottom-32 left-1/3 hidden h-96 w-96 rounded-full bg-indigo-500/[0.05] md:block" />
        </div>

        <LoginGarland look={look} className="md:hidden" />

        {showLanguage && (
          <div className="absolute top-4 right-4 md:hidden">
            <LanguageToggle />
          </div>
        )}

        {/* The portrait, with the hat sized and placed as parts of it so it
          stays on his head at either size. */}
        <div className="relative w-36 md:w-52">
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element -- a static file; next/image would ask the server to resize it
            <img
              src={logo.large}
              alt={brand.name}
              width={208}
              height={208}
              className="block h-auto w-full rounded-full border-[5px] border-white bg-white shadow-[0_12px_30px_rgba(30,41,90,0.18)]"
            />
          )}
          {christmas && <SantaHat id="mrtan-hat" className="absolute -top-[19%] left-[20%] w-[57%] -rotate-12" />}
        </div>
        <h1 className="relative mt-4 bg-gradient-to-r from-sky-600 to-indigo-600 bg-clip-text text-4xl font-extrabold text-transparent md:text-5xl">
          {brand.name}
        </h1>
        <div className="relative mt-4 h-1 w-12 rounded-full bg-gradient-to-r from-sky-400 to-indigo-400" />
        <p className="relative mt-3 inline-block rounded-full border border-indigo-200 px-4 py-1.5 text-sm font-semibold text-indigo-800">
          {brand.sub[lang]}
        </p>

        {/* The curve into the gradient: the white spills past the panel's
          right edge on a wide screen, and past its bottom on a phone. */}
        <svg
          aria-hidden
          viewBox="0 0 100 1000"
          preserveAspectRatio="none"
          className="absolute top-0 -right-[63px] hidden h-full w-16 text-white md:block"
        >
          <path d="M0 0 L42 0 C100 260 -10 620 58 1000 L0 1000 Z" fill="currentColor" />
        </svg>
        <svg
          aria-hidden
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          className="absolute right-0 -bottom-[39px] left-0 h-10 w-full text-white md:hidden"
        >
          <path d="M0 0 L0 40 C280 100 640 -12 1000 60 L1000 0 Z" fill="currentColor" />
        </svg>
      </aside>

      <section className="relative flex flex-1 flex-col items-center justify-center px-4 pt-14 pb-8 md:px-10 md:py-12">
        <LoginBackdrop look={look} />
        {showLanguage && (
          <div className="absolute top-5 right-5 z-30 hidden md:block">
            <LanguageToggle />
          </div>
        )}
        <div className="relative flex w-full max-w-sm items-center justify-center gap-12 lg:max-w-4xl">
          <div className="w-full max-w-sm">
            {images.length > 0 && (
              <LoginImages images={images} tone="dark" className="mb-5 lg:hidden" imgClassName="max-h-[25dvh]" />
            )}
            <h2 className="text-3xl font-extrabold text-white md:text-4xl">{heading}</h2>
            {intro && <p className="mt-1 text-sm text-sky-100">{intro}</p>}
            <div className="mt-5 rounded-3xl bg-white p-6 shadow-[0_12px_32px_rgba(15,23,60,0.25)]">{children}</div>
          </div>
          {images.length > 0 && (
            <LoginImages images={images} tone="dark" className="hidden w-[26rem] shrink-0 lg:flex" imgClassName="max-h-[75dvh]" />
          )}
        </div>
      </section>
      <LoginGarland look={look} className="z-20 hidden md:block" />
    </main>
  );
}
