import type { UiLang } from "@/lib/i18n";
import { shellText } from "@/lib/text/shell";

// Signed-in pages no longer carry a fixed notice: anything students should
// read there goes out as an announcement (/admin/announcements), which an
// admin can word, schedule and take down without a deploy.

/**
 * The signed-out variant. The landing and login pages are pinned to exactly
 * one viewport (h-dvh + overflow-hidden), so this is positioned absolutely
 * against their `relative` <main> - taking it out of flow means it cannot
 * push the centred content down and off the bottom of a short screen.
 */
export function DevDisclaimerNote({ lang = "en" }: { lang?: UiLang }) {
  return (
    <p className="absolute inset-x-0 bottom-0 z-10 px-4 pb-3 text-center text-[11px] leading-snug text-slate-500 short:pb-1">
      {shellText[lang].devDisclaimer}
    </p>
  );
}
