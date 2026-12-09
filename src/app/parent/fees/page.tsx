import { getUiLang } from "@/lib/i18n.server";
import { parentText } from "@/lib/text/parent";

/** Fees and receipts for a parent's children: not built yet, so it says so. */
export default async function ParentFeesPage() {
  const t = parentText[await getUiLang()];
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-sky-950">{t.feesTitle}</h1>
      <div className="rounded-2xl border border-sky-100 bg-white p-8 text-center">
        <p className="mx-auto mb-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">
          {t.comingSoon}
        </p>
        <p className="text-gray-600">{t.feesSoon}</p>
      </div>
    </div>
  );
}
