import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isPaymentHost } from "@/lib/fees";
import { frontDoorPath } from "@/lib/front-door.server";
import { LoginScreen } from "./login-screen";

// The payment site's login. On the portal, where the proxy sends anyone who
// is not logged in, it passes them - and where they were going - on to their
// own front door (lib/front-door.ts).
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  if (isPaymentHost((await headers()).get("host"))) return <LoginScreen callbackUrl={callbackUrl || "/"} />;
  const door = await frontDoorPath();
  redirect(callbackUrl ? `${door}?callbackUrl=${encodeURIComponent(callbackUrl)}` : door);
}
