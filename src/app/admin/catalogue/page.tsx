import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { deleteCatalogueItem, switchGiftExchange, toggleCatalogueItemActive } from "@/lib/actions/catalogue";
import { SubmitButton } from "@/components/submit-button";
import { AddStockForm } from "./add-stock-form";
import { PendingGifts } from "./pending-gifts";
import { centreLabel, centresWithin, getCentres } from "@/lib/centres";
import { giftExchangeStates } from "@/lib/gift-exchange.server";
import {
  canManageCentreKept,
  centreKeptWithin,
  currentVisibleCentreIds,
  studentsIn,
} from "@/lib/permissions";

const day = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kuala_Lumpur" });

export default async function AdminGiftExchangePage() {
  const student = { select: { name: true, grade: true, centre: { select: { name: true } } } };
  // A centre's admin sees the gifts their students see, and handles only
  // their own students' exchanges.
  const visible = await currentVisibleCentreIds();
  const mine = { student: studentsIn(visible) };
  const [items, pending, delivered, rejected, centres] = await Promise.all([
    prisma.catalogueItem.findMany({
      where: centreKeptWithin(visible),
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            // Every row, rejected included, decides whether the gift can be
            // deleted (the rows reference it); only the rest were exchanged.
            redemptions: true,
          },
        },
        redemptions: { where: { rejectedAt: null }, select: { id: true } },
        centres: { select: { centreId: true, centre: { select: { name: true } } } },
      },
    }),
    prisma.redemption.findMany({
      where: { deliveredAt: null, rejectedAt: null, ...mine },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        createdAt: true,
        student,
        catalogueItem: { select: { name: true } },
      },
    }),
    prisma.redemption.findMany({
      where: { deliveredAt: { not: null }, ...mine },
      orderBy: { deliveredAt: "desc" },
      take: 10,
      select: {
        id: true,
        createdAt: true,
        deliveredAt: true,
        student,
        catalogueItem: { select: { name: true } },
      },
    }),
    prisma.redemption.findMany({
      where: { rejectedAt: { not: null }, ...mine },
      orderBy: { rejectedAt: "desc" },
      take: 10,
      select: {
        id: true,
        cost: true,
        rejectedAt: true,
        rejectionReason: true,
        student,
        catalogueItem: { select: { name: true } },
      },
    }),
    getCentres(),
  ]);

  // The centres whose exchange this admin opens and closes. The students with
  // no centre yet are the super admin's, and get a row of their own.
  const switches: { id: string | null; name: string }[] = [
    ...centresWithin(centres, visible),
    ...(visible === null ? [{ id: null, name: centres.length > 0 ? "Students with no centre" : "All students" }] : []),
  ];
  const openStates = await giftExchangeStates(switches.map((s) => s.id));

  // By centre, then grade, then name - the order the gifts are handed out in:
  // each centre's are taken there.
  const pendingRows = pending
    .map((r) => ({
      id: r.id,
      student: r.student.name,
      grade: r.student.grade,
      centre: r.student.centre?.name ?? null,
      gift: r.catalogueItem.name,
      exchangedOn: day(r.createdAt),
    }))
    .sort(
      (a, b) =>
        (a.centre ?? "~").localeCompare(b.centre ?? "~") ||
        (a.grade ?? "~").localeCompare(b.grade ?? "~") ||
        a.student.localeCompare(b.student)
    );

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Gift Exchange</h1>
        <Link
          href="/admin/catalogue/new"
          className="rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700"
        >
          + New gift
        </Link>
      </div>

      {switches.length > 0 && (
        <section className="mb-6 rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="font-medium">&ldquo;Coming soon&rdquo; banner</h2>
          <p className="text-sm text-gray-600">
            While it is on, students see the banner and the gifts, without prices, and cannot exchange. Turn it off to
            show the prices and open the gift exchange. Gifts already exchanged are not affected.
          </p>
          <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100">
            {switches.map((s, i) => {
              const open = openStates[i];
              return (
                <li key={s.id ?? "none"} className="flex items-center justify-between gap-3 py-3 last:pb-0">
                  <div className="min-w-0">
                    <p className="font-medium">{s.name}</p>
                    <p className={`text-sm ${open ? "text-emerald-700" : "text-amber-700"}`}>
                      {open ? "Off · exchange is open" : "On · exchange is closed"}
                    </p>
                  </div>
                  <form action={switchGiftExchange.bind(null, s.id, !open)} className="shrink-0">
                    <SubmitButton
                      pendingText="Switching…"
                      aria-label={`Turn banner ${open ? "on" : "off"} for ${s.name}`}
                      className={`rounded-md px-4 py-2 text-sm font-medium text-white ${
                        open ? "bg-amber-700 hover:bg-amber-800" : "bg-emerald-600 hover:bg-emerald-700"
                      }`}
                    >
                      {open ? "Turn banner on" : "Turn banner off"}
                    </SubmitButton>
                  </form>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <PendingGifts
        pending={pendingRows}
        showCentre={centres.length > 0}
        recentlyDelivered={delivered.map((r) => ({
          id: r.id,
          student: r.student.name,
          grade: r.student.grade,
          centre: r.student.centre?.name ?? null,
          gift: r.catalogueItem.name,
          exchangedOn: day(r.createdAt),
          deliveredOn: day(r.deliveredAt!),
        }))}
        recentlyRejected={rejected.map((r) => ({
          id: r.id,
          student: r.student.name,
          grade: r.student.grade,
          centre: r.student.centre?.name ?? null,
          gift: r.catalogueItem.name,
          refunded: r.cost,
          reason: r.rejectionReason ?? "",
          rejectedOn: day(r.rejectedAt!),
        }))}
      />

      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.id} className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex gap-3">
                {item.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="h-16 w-16 shrink-0 rounded-md border border-gray-200 object-cover"
                  />
                )}
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-sm text-gray-500">
                    {item.cost} points · {item.redemptions.length} exchanged
                    {item.limitPerStudent !== null &&
                      ` · limit ${item.limitPerStudent} per student`}
                    {centres.length > 0 && ` · ${centreLabel(item.centres)}`}
                  </p>
                  <p className="mt-1 text-sm">
                    {item.stock === null ? (
                      <span className="text-gray-400">Stock not counted</span>
                    ) : item.stock === 0 ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700">
                        Out of stock
                      </span>
                    ) : (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          item.stock <= 3 ? "bg-amber-100 text-amber-800" : "bg-sky-50 text-sky-700"
                        }`}
                      >
                        {item.stock} in stock
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="flex shrink-0 items-center gap-2 text-sm">
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-medium ${
                      item.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {item.isActive ? "Active" : "Inactive"}
                  </span>
                  {canManageCentreKept(visible, item.centres.map((c) => c.centreId)) ? (
                    <>
                  <Link
                    href={`/admin/catalogue/${item.id}/edit`}
                    className="text-blue-600 hover:underline"
                  >
                    Edit
                  </Link>
                  <form action={toggleCatalogueItemActive.bind(null, item.id, !item.isActive)}>
                    <SubmitButton pendingText="..." className="text-blue-600 hover:underline">
                      {item.isActive ? "Deactivate" : "Activate"}
                    </SubmitButton>
                  </form>
                    </>
                  ) : (
                    // Goes to every centre, or to another one too: the super
                    // admin's to change.
                    <span className="text-xs text-gray-400">Set by the super admin</span>
                  )}
                  {item._count.redemptions === 0 && canManageCentreKept(visible, item.centres.map((c) => c.centreId)) && (
                    <form action={deleteCatalogueItem.bind(null, item.id)}>
                      <SubmitButton pendingText="Deleting…" className="text-red-600 hover:underline">
                        Delete
                      </SubmitButton>
                    </form>
                  )}
                </div>
                {canManageCentreKept(visible, item.centres.map((c) => c.centreId)) && (
                  <AddStockForm itemId={item.id} />
                )}
              </div>
            </div>
          </li>
        ))}
        {items.length === 0 && <p className="text-gray-500">No gifts yet.</p>}
      </ul>
    </div>
  );
}
