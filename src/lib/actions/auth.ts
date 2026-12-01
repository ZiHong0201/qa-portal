"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { authLang } from "@/lib/password.server";
import { loginLockMinutesLeft } from "@/lib/login-limit.server";
import { authText } from "@/lib/text/auth";

export type FormState = { error?: string };

export async function loginAction(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const email = formData.get("email");
  const password = formData.get("password");
  const callbackUrl = (formData.get("callbackUrl") as string) || "/";

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: callbackUrl,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      const t = authText[await authLang()];
      // Said plainly when it is the lock that refused them, so a student
      // with the right password is not left retyping it.
      const minutes =
        typeof email === "string" ? await loginLockMinutesLeft(email.trim().toLowerCase()) : null;
      return { error: minutes ? t.loginLocked(minutes) : t.invalidLogin };
    }
    throw error;
  }

  return {};
}
