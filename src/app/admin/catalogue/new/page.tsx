import { CatalogueForm } from "../catalogue-form";
import { createCatalogueItem } from "@/lib/actions/catalogue";
import { centresWithin, getCentres } from "@/lib/centres";
import { currentVisibleCentreIds } from "@/lib/permissions";

export default async function NewCatalogueItemPage() {
  const visible = await currentVisibleCentreIds();
  const centres = centresWithin(await getCentres(), visible);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">New gift</h1>
      <CatalogueForm
        action={createCatalogueItem}
        centres={centres}
        mustPick={visible !== null}
        submitLabel="Create item"
      />
    </div>
  );
}
