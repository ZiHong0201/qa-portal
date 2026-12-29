import { redirect } from "next/navigation";
import { SIMULATIONS_ON } from "@/lib/simulations";

// While simulations are off, an old link or bookmark goes to the staff home page.
export default function AdminSimulationsLayout({ children }: { children: React.ReactNode }) {
  if (!SIMULATIONS_ON) redirect("/admin");
  return children;
}
