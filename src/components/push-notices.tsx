"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useUiLang } from "@/components/ui-language";
import { pushText } from "@/lib/text/push";
import { getPushKey, savePushSubscription } from "@/lib/actions/push";

// Turning on pop-ups for new sets, on this phone or browser. The browser keeps
// the real switch (its permission and its subscription); the server only holds
// the address to send to.

type PushState = "checking" | "unsupported" | "iphone" | "blocked" | "off" | "on";

const DISMISS_KEY = "push-banner-dismissed";
const PUT_OFF_MS = 3 * 24 * 60 * 60 * 1000;
const SYNC_KEY = "push-synced";

function readState(): Exclude<PushState, "checking" | "off" | "on"> | "ask" {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) {
    return Notification.permission === "denied" ? "blocked" : "ask";
  }
  // An iPhone has push only once the portal is opened from the home screen.
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone ? "iphone" : "unsupported";
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (Notification.permission !== "granted") return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function usePush() {
  const lang = useUiLang();
  const [state, setState] = useState<PushState>("checking");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    const check = async (): Promise<PushState> => {
      const found = readState();
      if (found !== "ask") return found;
      return (await currentSubscription()) ? "on" : "off";
    };
    check()
      .then((s) => live && setState(s))
      .catch(() => live && setState("unsupported"));
    return () => {
      live = false;
    };
  }, []);

  const turnOn = useCallback(async () => {
    setBusy(true);
    setFailed(false);
    try {
      // First, while this still counts as the student's tap: Safari insists.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const key = await getPushKey();
      if (!key) throw new Error("no key");
      const registration = await navigator.serviceWorker.ready;
      // A leftover one may be signed up with another key, which cannot be reused.
      await (await registration.pushManager.getSubscription())?.unsubscribe();
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes(key),
      });
      if (!(await savePushSubscription(subscription.toJSON(), lang))) {
        await subscription.unsubscribe();
        throw new Error("not saved");
      }
      setState("on");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, [lang]);

  return { state, busy, failed, turnOn };
}

/**
 * On every student page, unseen: once per visit, tells the server who is using
 * a device that has pop-ups on, and in which language. Covers a phone shared
 * by two students, and an address the browser has changed.
 */
export function PushSync({ userId }: { userId: string }) {
  const lang = useUiLang();
  useEffect(() => {
    if (readState() !== "ask") return;
    const sync = async () => {
      const subscription = await currentSubscription();
      if (!subscription) return;
      const mark = `${userId}|${lang}|${subscription.endpoint}`;
      if (sessionStorage.getItem(SYNC_KEY) === mark) return;
      if (await savePushSubscription(subscription.toJSON(), lang)) sessionStorage.setItem(SYNC_KEY, mark);
    };
    // Tried again on the next page.
    sync().catch(() => {});
  }, [userId, lang]);
  return null;
}

/** The pages the banner heads: home, My sets and the new sets page - never over a question. */
const BANNER_PAGES = /\/dashboard(\/sets(\/new)?)?$/;

/**
 * At the very top of the page, above everything else, until the student turns
 * pop-ups on. Closing it only puts it off for a few days.
 */
export function PushBanner() {
  const t = pushText[useUiLang()];
  const pathname = usePathname();
  const { state, busy, failed, turnOn } = usePush();
  const [dismissed, setDismissed] = useState(false);

  // Off is only known in the browser, after the first check, so this never
  // differs from what the server drew.
  if (state !== "off" || dismissed || !BANNER_PAGES.test(pathname) || putOffLately()) return null;

  return (
    <section className="relative mb-4 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-4 text-white shadow-md">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3 pr-8 sm:pr-0">
          <span aria-hidden className="text-3xl">
            🔔
          </span>
          <div className="min-w-0">
            <h2 className="text-lg leading-tight font-bold">{t.bannerTitle}</h2>
            <p className="mt-0.5 text-sm text-emerald-50">{t.bannerText}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={turnOn}
          disabled={busy}
          className="w-full shrink-0 rounded-xl bg-amber-300 px-5 py-2.5 font-bold text-amber-950 shadow-sm hover:bg-amber-200 active:scale-[0.98] disabled:opacity-70 sm:mr-8 sm:w-auto"
        >
          {busy ? t.turningOn : t.turnOn}
        </button>
      </div>
      <button
        type="button"
        aria-label={t.notNow}
        onClick={() => {
          setDismissed(true);
          try {
            localStorage.setItem(DISMISS_KEY, String(Date.now()));
          } catch {
            // It simply returns next visit.
          }
        }}
        className="absolute top-2 right-2 rounded-lg px-2.5 py-1.5 text-sm text-emerald-50 hover:bg-white/15"
      >
        ✕
      </button>
      {failed && <p className="mt-2 text-sm font-semibold text-amber-200">{t.failed}</p>}
    </section>
  );
}

function putOffLately(): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISS_KEY) ?? 0) < PUT_OFF_MS;
  } catch {
    return false;
  }
}

/**
 * On My sets and the new sets page, for a device where the banner's button
 * cannot work yet: what to do first. Nothing once pop-ups are on.
 */
export function PushHelp() {
  const t = pushText[useUiLang()];
  const { state } = usePush();
  if (state !== "blocked" && state !== "iphone") return null;
  return (
    <section className="mb-4 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <span aria-hidden className="text-xl">
        🔔
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold text-amber-950">{t.helpTitle}</h2>
        <p className="text-xs text-amber-900">{t[state]}</p>
      </div>
    </section>
  );
}
