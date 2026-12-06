import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isStaff } from "@/lib/permissions";
import { CENTRE_LINKS, centreForLink } from "@/lib/centres";
import { LoginScreen } from "@/app/login/login-screen";

// exercise-portal.app/yhideal: the address given to YH Ideal's students. The
// login page, naming the centre, whose "request one" asks no centre question.
export default async function YhIdealPage() {
  const session = await auth();
  if (session) redirect(isStaff(session) ? "/admin" : "/dashboard");
  const centre = await centreForLink("yhideal");
  return (
    <LoginScreen
      callbackUrl="/"
      requestHref="/yhideal/request-account"
      centreName={centre?.name ?? CENTRE_LINKS.yhideal}
    />
  );
}
