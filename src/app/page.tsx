import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { isStaff } from "@/lib/permissions";
import { FRONT_DOORS } from "@/lib/front-door";
import { rememberedFrontDoor } from "@/lib/front-door.server";

// The bare address leads nowhere: students come in through their centre's own
// door (/mrtan, /yhidealacademy). It is still where logging in lands, so a
// signed-in visitor is sent on to their own home; and a browser that has come
// through a door before - the installed app opens here - goes back to it.
// (The payment site's front page is rewritten to /payment before reaching this.)
export default async function Home() {
  const session = await auth();
  if (session) redirect(isStaff(session) ? "/admin" : "/dashboard");
  const door = await rememberedFrontDoor();
  if (door) redirect(FRONT_DOORS[door].path);
  notFound();
}
