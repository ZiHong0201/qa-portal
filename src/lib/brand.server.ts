import type { Session } from "next-auth";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { visibleCentreIds } from "@/lib/permissions";
import { getCentres } from "@/lib/centres";
import { getStudentNav } from "@/lib/points";
import { BRANDS, type Brand, brandForCentreName } from "@/lib/brand";
import { prisma } from "@/lib/prisma";
import { FRONT_DOORS, FRONT_DOOR_COOKIE, isFrontDoorSlug } from "@/lib/front-door";

/** The brand for a student at this centre (none: Mr Tan). */
export async function brandForCentreId(centreId: string | null | undefined): Promise<Brand> {
  if (!centreId) return BRANDS.mrtan;
  return brandForCentreName((await getCentres()).find((c) => c.id === centreId)?.name);
}

/**
 * The brand of whoever is looking: a student's comes from their centre,
 * staff's from theirs (brandForStaff), a parent's from their children's
 * (brandForParent); signed-out visitors see Mr Tan.
 * Reuses the nav's cached query, so it costs nothing on a page that draws
 * the nav.
 */
export async function viewerBrand(): Promise<Brand> {
  const session = await auth();
  if (session?.user.role === "PARENT") return brandForParent(session.user.id);
  if (session && session.user.role !== "STUDENT") return brandForStaff(session);
  if (session?.user.role !== "STUDENT") return BRANDS.mrtan;
  return brandForCentreId((await getStudentNav(session.user.id)).centreId);
}

/**
 * The brand for a page that sets none of its own (forgot-password, /play, a
 * wrong address...): the viewer's when logged in; logged out, that of the
 * centre's door this browser last came through (/yhidealacademy...), so a
 * YH Ideal student who adds the portal to their phone from such a page gets
 * their centre's name and icon, not Mr Tan's.
 */
export async function fallbackBrand(): Promise<Brand> {
  if (await auth()) return viewerBrand();
  const door = (await cookies()).get(FRONT_DOOR_COOKIE)?.value;
  return isFrontDoorSlug(door) ? brandForCentreName(FRONT_DOORS[door].centreName) : BRANDS.mrtan;
}

/**
 * The brand a member of staff works under: their centre's, when every centre
 * they have is the same brand; Mr Tan for the super admin, and for anyone
 * with no centre or with centres of different brands.
 */
export async function brandForStaff(session: Session): Promise<Brand> {
  const visible = await visibleCentreIds(session);
  return visible === null ? BRANDS.mrtan : brandForCentreIds(visible);
}

/** The brand shared by all these centres; Mr Tan for none, or a mix. */
export async function brandForCentreIds(centreIds: string[]): Promise<Brand> {
  if (centreIds.length === 0) return BRANDS.mrtan;
  const brands = await Promise.all(centreIds.map((id) => brandForCentreId(id)));
  return brands.every((b) => b.key === brands[0].key) ? brands[0] : BRANDS.mrtan;
}

/** A parent's brand: their children's centres', when those share one; Mr Tan otherwise. */
export async function brandForParent(parentId: string): Promise<Brand> {
  const rows = await prisma.parentChild.findMany({
    where: { parentId },
    select: { student: { select: { centreId: true } } },
  });
  const ids = rows.map((r) => r.student.centreId).filter((id): id is string => !!id);
  return brandForCentreIds(Array.from(new Set(ids)));
}

/** A brand's admin login: its front door with /admin on the end. */
export function staffLoginPath(brand: Brand): string {
  return `${brand.loginPath}/admin`;
}
