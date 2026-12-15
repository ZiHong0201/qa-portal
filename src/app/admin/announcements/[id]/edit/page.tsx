import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AnnouncementForm } from "../../announcement-form";
import { updateAnnouncement } from "@/lib/actions/announcements";
import { dateToLocalInput, isPlacement } from "@/lib/announcements";
import { centresWithin, getCentres } from "@/lib/centres";
import { canManageCentreKept, currentVisibleCentreIds } from "@/lib/permissions";

export default async function EditAnnouncementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [item, allCentres, visible] = await Promise.all([
    prisma.announcement.findUnique({ where: { id }, include: { centres: true } }),
    getCentres(),
    currentVisibleCentreIds(),
  ]);
  const centres = centresWithin(allCentres, visible);
  // Not theirs to change: the same 404 as no such thing.
  if (!item || !canManageCentreKept(visible, item.centres.map((c) => c.centreId))) notFound();

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">Edit announcement</h1>
      <AnnouncementForm
        action={updateAnnouncement.bind(null, item.id)}
        submitLabel="Save changes"
        centres={centres}
        mustPick={visible !== null}
        initial={{
          message: item.message,
          // Formatted server-side so the form stays free of timezone maths.
          startsAt: dateToLocalInput(item.startsAt),
          endsAt: dateToLocalInput(item.endsAt),
          isActive: item.isActive,
          centreIds: item.centres.map((c) => c.centreId),
          placement: isPlacement(item.placement) ? item.placement : "bar",
        }}
      />
    </div>
  );
}
