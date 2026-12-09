import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { viewerBrand } from "@/lib/brand.server";
import {
  DEFAULT_FRONT_DOOR,
  DOOR_HEADER,
  FRONT_DOORS,
  FRONT_DOOR_COOKIE,
  PAGE_PATH_HEADER,
  type FrontDoorSlug,
  isDoorAppPath,
  isFrontDoorSlug,
} from "@/lib/front-door";

/** The door this browser last came through, or null if it never has. */
export async function rememberedFrontDoor(): Promise<FrontDoorSlug | null> {
  const v = (await cookies()).get(FRONT_DOOR_COOKIE)?.value;
  return isFrontDoorSlug(v) ? v : null;
}

/** The path of this browser's door: the remembered one, or the default. */
export async function frontDoorPath(): Promise<string> {
  return FRONT_DOORS[(await rememberedFrontDoor()) ?? DEFAULT_FRONT_DOOR].path;
}

/**
 * What the viewer's own pages are prefixed with: a student's centre's address
 * ("/yhidealacademy"; Mr Tan's "/mrtan" for EC and students without a
 * centre), nothing for staff. Links to /dashboard... and /account start with it.
 */
export async function viewerBase(): Promise<string> {
  const session = await auth();
  if (session?.user.role !== "STUDENT") return "";
  return (await viewerBrand()).loginPath;
}

/** Where someone lands once logged in. */
export async function viewerHome(): Promise<string> {
  const session = await auth();
  if (!session) return await frontDoorPath();
  if (session.user.role === "PARENT") return "/parent";
  if (session.user.role !== "STUDENT") return "/admin";
  return `${await viewerBase()}/dashboard`;
}

/**
 * Moves a page reached at someone else's address to the viewer's own: a YH
 * Ideal student who types /dashboard, or follows an EC link, goes to
 * /yhidealacademy/dashboard; staff under a centre's address lose the prefix.
 * Uses what the proxy recorded, so a page it did not see stays put.
 */
export async function keepToOwnAddress(): Promise<void> {
  const h = await headers();
  const page = h.get(PAGE_PATH_HEADER);
  if (!page || !isDoorAppPath(page.split("?")[0])) return;
  const door = h.get(DOOR_HEADER);
  const have = isFrontDoorSlug(door) ? FRONT_DOORS[door].path : "";
  const want = await viewerBase();
  if (have !== want) redirect(want + page);
}
