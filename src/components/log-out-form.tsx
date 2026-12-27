"use client";

import { useEffect, useState } from "react";

// Outside the proxy's matcher, and must stay so.
const LOGOUT_PATH = "/logout";
// When this browser last logged out, for LoggedOutGuard.
const LOGGED_OUT_AT = "portal-logged-out-at";

/**
 * The log-out button, everywhere: a plain form post to /logout (see that
 * route), so it works even where the page's scripts have not loaded. `to` is
 * the login page it lands on.
 */
export function LogOutForm({
  to,
  children,
  pendingText,
  className,
  buttonClassName = "",
}: {
  to: string;
  children: React.ReactNode;
  pendingText: string;
  className?: string;
  buttonClassName?: string;
}) {
  const [pending, setPending] = useState(false);
  return (
    <form
      method="post"
      action={LOGOUT_PATH}
      className={className}
      onSubmit={() => {
        setPending(true);
        try {
          localStorage.setItem(LOGGED_OUT_AT, String(Date.now()));
        } catch {
          // Storage blocked: only LoggedOutGuard's extra check is lost.
        }
      }}
    >
      <input type="hidden" name="to" value={to} />
      <button
        type="submit"
        aria-busy={pending}
        className={`${buttonClassName} ${pending ? "cursor-wait opacity-50" : ""}`}
      >
        {pending ? pendingText : children}
      </button>
    </form>
  );
}

/**
 * Some browsers keep a whole page frozen in memory and bring it back on Back
 * without asking the server. If it was opened before the last log out, load it
 * again, which leads to the login page. Mounted once, in the root layout.
 */
export function LoggedOutGuard() {
  useEffect(() => {
    function onPageShow(e: PageTransitionEvent) {
      if (!e.persisted) return;
      try {
        if (Number(localStorage.getItem(LOGGED_OUT_AT)) > performance.timeOrigin) window.location.reload();
      } catch {
        // Storage blocked: leave the page be.
      }
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  return null;
}
