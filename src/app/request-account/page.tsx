import { redirect } from "next/navigation";
import { frontDoorPath } from "@/lib/front-door.server";

// Requests come in through a centre's own front door, which fills in the
// centre; an old link here is passed on to this browser's.
export default async function RequestAccountPage() {
  redirect(`${await frontDoorPath()}/request-account`);
}
