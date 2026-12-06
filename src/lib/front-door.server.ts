import { cookies } from "next/headers";
import { DEFAULT_FRONT_DOOR, FRONT_DOORS, FRONT_DOOR_COOKIE, type FrontDoorSlug, isFrontDoorSlug } from "@/lib/front-door";

/** The door this browser last came through, or null if it never has. */
export async function rememberedFrontDoor(): Promise<FrontDoorSlug | null> {
  const v = (await cookies()).get(FRONT_DOOR_COOKIE)?.value;
  return isFrontDoorSlug(v) ? v : null;
}

/** The path of this browser's door: the remembered one, or the default. */
export async function frontDoorPath(): Promise<string> {
  return FRONT_DOORS[(await rememberedFrontDoor()) ?? DEFAULT_FRONT_DOOR].path;
}
