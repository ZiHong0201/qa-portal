import { cookies } from "next/headers";
import { THEME_COOKIE, isTheme, type Theme } from "@/lib/theme";

/**
 * The visitor's Day / Night choice; Day until they pick Night.
 *
 * Night is for the signed-in portal only. The login, request-account and
 * password pages were designed for Day alone - their glass card and backdrop
 * turn muddy under the Night palette - and the choice outlives a log out, so
 * a signed-out visitor is always drawn in Day. The choice is kept, and comes
 * back with their next sign-in.
 *
 * "Signed in" is read from the presence of Auth.js's session cookie rather
 * than auth(), which would cost a database read on every page: logging out
 * deletes that cookie, which is the case that matters here.
 */
export async function getTheme(): Promise<Theme> {
  const jar = await cookies();
  const value = jar.get(THEME_COOKIE)?.value;
  if (!isTheme(value) || value === "light") return "light";
  const signedIn = jar.getAll().some((c) => /^(__Secure-)?authjs\.session-token(\.\d+)?$/.test(c.name));
  return signedIn ? value : "light";
}
