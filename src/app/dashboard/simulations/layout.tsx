import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { viewerBase } from "@/lib/front-door.server";
import { getStudentNav } from "@/lib/points";

// A student with no simulations to open has no such page: an old link or
// bookmark goes to the home page.
export default async function StudentSimulationsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session || !(await getStudentNav(session.user.id)).simulationsEnabled) {
    redirect(`${await viewerBase()}/dashboard`);
  }
  return children;
}
