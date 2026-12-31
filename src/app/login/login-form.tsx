"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { loginAction } from "@/lib/actions/auth";
import type { UiLang } from "@/lib/i18n";
import { authText } from "@/lib/text/auth";
import type { BrandKey } from "@/lib/brand";
import { FORM_THEMES } from "@/components/form-theme";
import { forgetFireworksSeen } from "@/lib/new-year";

/**
 * The language comes from the page rather than useUiLang(), because the page
 * pins English on the payment site whatever the cookie says.
 */
export function LoginForm({
  callbackUrl,
  lang,
  theme = "mrtan",
}: {
  callbackUrl: string;
  lang: UiLang;
  /** Whose colours: YH Ideal's page draws the form in its slate-blue. */
  theme?: BrandKey;
}) {
  const t = authText[lang];
  const th = FORM_THEMES[theme];
  const [state, formAction, pending] = useActionState(loginAction, {});
  // Whoever logs in next is greeted afresh on New Year's Day.
  useEffect(forgetFireworksSeen, []);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {state.error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
          {state.error}
        </p>
      )}
      <div>
        <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="email">
          {t.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          className={th.field}
        />
      </div>
      <div>
        <div className="mb-1 flex items-baseline justify-between">
          <label className="block text-sm font-semibold text-slate-700" htmlFor="password">
            {t.password}
          </label>
          <Link href="/forgot-password" className={`text-xs ${th.link}`}>
            {t.forgotPassword}
          </Link>
        </div>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
          className={th.field}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className={th.button}
      >
        {pending ? t.loggingIn : t.logIn}
      </button>
    </form>
  );
}
