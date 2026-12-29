import { redirect } from "next/navigation";
import { viewerBase } from "@/lib/front-door.server";
import { SIMULATIONS_ON } from "@/lib/simulations";

// While simulations are off, an old link or bookmark goes to the home page.
export default async function StudentSimulationsLayout({ children }: { children: React.ReactNode }) {
  if (!SIMULATIONS_ON) redirect(`${await viewerBase()}/dashboard`);
  return children;
}
