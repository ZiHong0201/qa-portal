import { auth } from "@/auth";
import { getCentres } from "@/lib/centres";
import { getStudentNav } from "@/lib/points";
import { BRANDS, type Brand, brandForCentreName } from "@/lib/brand";

/** The brand for a student at this centre (none: Mr Tan). */
export async function brandForCentreId(centreId: string | null | undefined): Promise<Brand> {
  if (!centreId) return BRANDS.mrtan;
  return brandForCentreName((await getCentres()).find((c) => c.id === centreId)?.name);
}

/**
 * The brand of whoever is looking: a student's comes from their centre;
 * staff and signed-out visitors see Mr Tan. Reuses the nav's cached query,
 * so it costs nothing on a page that draws the nav.
 */
export async function viewerBrand(): Promise<Brand> {
  const session = await auth();
  if (session?.user.role !== "STUDENT") return BRANDS.mrtan;
  return brandForCentreId((await getStudentNav(session.user.id)).centreId);
}
