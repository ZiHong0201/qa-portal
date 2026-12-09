import { getUiLang } from "@/lib/i18n.server";
import { parentText } from "@/lib/text/parent";
import { CARD } from "../child-parts";

/** Fees and receipts for a parent's children: not built yet, so it says so. */
export default async function ParentFeesPage() {
  const t = parentText[await getUiLang()];
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-(--pa-ink)">{t.feesTitle}</h1>
      <div className={`${CARD} flex flex-col items-center gap-3 py-10 text-center`}>
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-(--pa-soft) text-(--pa-ink)">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" aria-hidden>
            <path
              d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z M9 8h6 M9 12h6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <p className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">{t.comingSoon}</p>
        <p className="max-w-sm text-gray-600">{t.feesSoon}</p>
      </div>
    </div>
  );
}
