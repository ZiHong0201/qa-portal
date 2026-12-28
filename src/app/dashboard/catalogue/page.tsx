import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getStudentBalance, getStudentNav } from "@/lib/points";
import { RedeemButton } from "./redeem-button";
import { getUiLang } from "@/lib/i18n.server";
import { dateLocale } from "@/lib/i18n";
import { rewardsText } from "@/lib/text/rewards";
import { shownAtCentre } from "@/lib/centres";
import { isGiftExchangeOpen } from "@/lib/gift-exchange.server";

export default async function GiftExchangePage() {
  const session = await auth();
  const userId = session!.user.id;
  const lang = await getUiLang();
  const t = rewardsText[lang].gift;

  // The gifts offered at the student's own centre, and those for every centre.
  // The layout has already read the student's nav, so this costs nothing.
  const { centreId } = await getStudentNav(userId);
  const [balance, items, redemptions, open] = await Promise.all([
    getStudentBalance(userId),
    prisma.catalogueItem.findMany({
      where: { isActive: true, ...shownAtCentre(centreId) },
      orderBy: { cost: "asc" },
    }),
    prisma.redemption.findMany({
      where: { studentId: userId },
      orderBy: { createdAt: "desc" },
      include: { catalogueItem: { select: { name: true } } },
    }),
    isGiftExchangeOpen(centreId),
  ]);

  // Rejected exchanges were refunded and do not use up a limit.
  const mine = new Map<string, number>();
  for (const r of redemptions) {
    if (!r.rejectedAt) mine.set(r.catalogueItemId, (mine.get(r.catalogueItemId) ?? 0) + 1);
  }

  const onTheWay = redemptions.some((r) => !r.rejectedAt && !r.deliveredAt);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">
          ⭐ {t.balance(balance.balance)}
        </span>
      </div>

      {!open && (
        <section className="mb-5 flex items-center gap-4 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-700 p-4 text-white shadow-md sm:p-5">
          <span className="text-4xl sm:text-5xl" aria-hidden="true">
            🎁
          </span>
          <div className="min-w-0">
            <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">
              {t.comingSoon}
            </span>
            <h2 className="mt-1.5 text-lg leading-snug font-bold">{t.comingSoonTitle}</h2>
            <p className="mt-0.5 text-sm text-sky-100">
              {items.length === 0 ? t.comingSoonHelpNoGifts : t.comingSoonHelp}
            </p>
          </div>
        </section>
      )}

      {items.length === 0 ? (
        // Closed with nothing listed yet: the banner has already said so.
        open && <p className="mb-8 text-gray-500">{t.noGifts}</p>
      ) : (
        <ul className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item) => {
            const taken = mine.get(item.id) ?? 0;
            const atLimit = item.limitPerStudent !== null && taken >= item.limitPerStudent;
            const outOfStock = item.stock !== null && item.stock <= 0;
            const lowStock = item.stock !== null && item.stock > 0 && item.stock <= 3;
            return (
              <li
                key={item.id}
                className="flex flex-col rounded-lg border border-gray-200 bg-white p-3"
              >
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="mb-2 aspect-[4/3] w-full rounded-md border border-gray-100 object-cover"
                  />
                ) : (
                  <div className="mb-2 flex aspect-[4/3] w-full items-center justify-center rounded-md bg-gray-50 text-3xl">
                    🎁
                  </div>
                )}
                <p className="font-medium leading-snug">{item.name}</p>
                {item.description && (
                  <p className="line-clamp-1 text-xs text-gray-500" title={item.description}>
                    {item.description}
                  </p>
                )}
                {/* Only what changes the student's choice: running low, or how many of their limit they've used. */}
                <p className="mt-1 min-h-4 text-xs">
                  {lowStock && <span className="font-medium text-amber-700">{t.onlyLeft(item.stock!)}</span>}
                  {lowStock && item.limitPerStudent !== null && <span className="text-gray-300"> · </span>}
                  {item.limitPerStudent !== null && (
                    <span className="text-gray-500">{t.taken(item.limitPerStudent, taken)}</span>
                  )}
                </p>
                <div className="mt-auto pt-2">
                  {open ? (
                    <RedeemButton
                      itemId={item.id}
                      cost={item.cost}
                      balance={balance.balance}
                      blocked={outOfStock ? t.outOfStock : atLimit ? t.limitReached : null}
                    />
                  ) : (
                    // No price until it opens: a high one worries students
                    // while there is nothing they can do about it yet.
                    <p className="rounded-md bg-gray-100 px-3 py-1.5 text-center text-sm font-medium text-gray-600">
                      {t.comingSoon}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {redemptions.length > 0 && (
        <details open={onTheWay} className="group rounded-lg border border-gray-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 font-medium">
            {t.yourExchanges(redemptions.length)}
            <span className="text-gray-400 transition group-open:rotate-180">▾</span>
          </summary>
          <ul className="divide-y divide-gray-100 border-t border-gray-100 text-sm">
            {redemptions.map((r) => {
              const status = r.rejectedAt
                ? { icon: "↩️", label: t.refunded, cls: "text-rose-700" }
                : r.deliveredAt
                  ? { icon: "✅", label: t.delivered, cls: "text-green-700" }
                  : { icon: "🚚", label: t.onTheWay, cls: "text-amber-700" };
              return (
                <li
                  key={r.id}
                  className="px-3 py-2"
                  title={r.createdAt.toLocaleDateString(dateLocale(lang))}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      <span aria-hidden="true">{status.icon}</span> {r.catalogueItem.name}
                    </span>
                    <span className="shrink-0 text-xs text-gray-500">
                      <span className={status.cls}>{status.label}</span>
                      {!r.rejectedAt && <> · {t.spent(r.cost)}</>}
                    </span>
                  </div>
                  {r.rejectedAt && r.rejectionReason && (
                    <p className="mt-0.5 text-xs text-rose-700">{t.reason(r.rejectionReason)}</p>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
