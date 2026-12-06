import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CatalogueForm } from "../../catalogue-form";
import { updateCatalogueItem } from "@/lib/actions/catalogue";
import { centresWithin, getCentres } from "@/lib/centres";
import { canManageCentreKept, currentVisibleCentreIds } from "@/lib/permissions";

export default async function EditCatalogueItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [item, allCentres, visible] = await Promise.all([
    prisma.catalogueItem.findUnique({ where: { id }, include: { centres: true } }),
    getCentres(),
    currentVisibleCentreIds(),
  ]);
  // Not theirs to change: the same 404 as no such gift.
  if (!item || !canManageCentreKept(visible, item.centres.map((c) => c.centreId))) notFound();
  const centres = centresWithin(allCentres, visible);

  const action = updateCatalogueItem.bind(null, item.id);

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold">Edit gift</h1>
      <CatalogueForm
        action={action}
        submitLabel="Save changes"
        centres={centres}
        mustPick={visible !== null}
        initial={{
          name: item.name,
          description: item.description,
          cost: item.cost,
          imageUrl: item.imageUrl,
          stock: item.stock,
          limitPerStudent: item.limitPerStudent,
          centreIds: item.centres.map((c) => c.centreId),
        }}
      />
    </div>
  );
}
