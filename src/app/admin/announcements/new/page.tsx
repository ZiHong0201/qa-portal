import { AnnouncementForm } from "../announcement-form";
import { createAnnouncement } from "@/lib/actions/announcements";
import { centresWithin, getCentres } from "@/lib/centres";
import { currentVisibleCentreIds } from "@/lib/permissions";

export default async function NewAnnouncementPage() {
  const visible = await currentVisibleCentreIds();
  const centres = centresWithin(await getCentres(), visible);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">New announcement</h1>
      <AnnouncementForm action={createAnnouncement} centres={centres} mustPick={visible !== null} submitLabel="Create announcement" />
    </div>
  );
}
