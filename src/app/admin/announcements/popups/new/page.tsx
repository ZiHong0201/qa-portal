import { PopupForm } from "../../popup-form";
import { createPopupAd } from "@/lib/actions/announcements";
import { centresWithin, getCentres } from "@/lib/centres";
import { currentVisibleCentreIds } from "@/lib/permissions";

export default async function NewPopupAdPage() {
  const visible = await currentVisibleCentreIds();
  const centres = centresWithin(await getCentres(), visible);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">New pop-up ad</h1>
      <PopupForm action={createPopupAd} centres={centres} mustPick={visible !== null} submitLabel="Create pop-up" />
    </div>
  );
}
