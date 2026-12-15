import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PopupForm } from "../../../popup-form";
import { updatePopupAd } from "@/lib/actions/announcements";
import { dateToLocalInput, isPopupPlacement } from "@/lib/announcements";
import { centresWithin, getCentres } from "@/lib/centres";
import { canManageCentreKept, currentVisibleCentreIds } from "@/lib/permissions";

export default async function EditPopupAdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [ad, allCentres, visible] = await Promise.all([
    prisma.popupAd.findUnique({ where: { id }, include: { centres: true } }),
    getCentres(),
    currentVisibleCentreIds(),
  ]);
  const centres = centresWithin(allCentres, visible);
  // Not theirs to change: the same 404 as no such thing.
  if (!ad || !canManageCentreKept(visible, ad.centres.map((c) => c.centreId))) notFound();

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">Edit pop-up ad</h1>
      <PopupForm
        action={updatePopupAd.bind(null, ad.id)}
        submitLabel="Save changes"
        centres={centres}
        mustPick={visible !== null}
        initial={{
          title: ad.title ?? "",
          linkUrl: ad.linkUrl ?? "",
          imageUrl: ad.imageUrl,
          startsAt: dateToLocalInput(ad.startsAt),
          endsAt: dateToLocalInput(ad.endsAt),
          isActive: ad.isActive,
          centreIds: ad.centres.map((c) => c.centreId),
          placement: isPopupPlacement(ad.placement) ? ad.placement : "popup",
        }}
      />
    </div>
  );
}
