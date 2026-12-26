"use client";

import { useCallback, useEffect, useState } from "react";
import { useUiLang } from "@/components/ui-language";
import { pushText } from "@/lib/text/push";
import { getPushKey, removePushSubscription, savePushSubscription } from "@/lib/actions/push";

// Turning on pop-ups for new sets, on this phone or browser. The browser keeps
// the real switch (its permission and its subscription); the server only holds
// the address to send to.

type PushState = "checking" | "unsupported" | "iphone" | "blocked" | "off" | "on";

const DISMISS_KEY = "push-banner-dismissed";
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

  const turnOff = useCallback(async () => {
    setBusy(true);
    setFailed(false);
    try {
      const subscription = await currentSubscription();
      if (subscription) {
        // The browser first: once that is off nothing can arrive, whatever the server holds.
        await subscription.unsubscribe();
        await removePushSubscription(subscription.endpoint).catch(() => {});
      }
      setState("off");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, failed, turnOn, turnOff };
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

/** On the home page of a phone, until they turn pop-ups on or say not now. */
export function PushBanner() {
  const t = pushText[useUiLang()];
  const { state, busy, failed, turnOn } = usePush();
  const [dismissed, setDismissed] = useState(false);

  // Off is only known in the browser, after the first check, so this never
  // differs from what the server drew.
  if (state !== "off" || dismissed || wasDismissed()) return null;
  if (!window.matchMedia("(pointer: coarse)").matches) return null;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="text-2xl">
          🔔
        </span>
        <p className="min-w-0 flex-1 text-sm font-semibold text-emerald-900">{t.bannerTitle}</p>
        <button
          type="button"
          onClick={turnOn}
          disabled={busy}
          className="shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {busy ? t.turningOn : t.turnOn}
        </button>
        <button
          type="button"
          aria-label={t.notNow}
          onClick={() => {
            setDismissed(true);
            try {
              localStorage.setItem(DISMISS_KEY, "1");
            } catch {
              // It simply returns next visit.
            }
          }}
          className="shrink-0 rounded-lg px-2 py-1.5 text-sm text-emerald-800 hover:bg-emerald-100"
        >
          ✕
        </button>
      </div>
      {failed && <p className="mt-2 text-sm text-red-700">{t.failed}</p>}
    </div>
  );
}

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/** The lasting switch, on My sets and the new sets page. */
export function PushSwitch() {
  const t = pushText[useUiLang()];
  const { state, busy, failed, turnOn, turnOff } = usePush();
  if (state === "checking" || state === "unsupported") return null;
  return (
    <section className="mt-8 rounded-xl border border-gray-200 bg-white px-4 py-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="text-xl">
          🔔
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-gray-900">{t.switchTitle}</h2>
          <p className="text-xs text-gray-500">{t[state]}</p>
        </div>
        {(state === "on" || state === "off") && (
          <button
            type="button"
            onClick={state === "on" ? turnOff : turnOn}
            disabled={busy}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-60 ${
              state === "on"
                ? "border border-gray-300 text-gray-700 hover:bg-gray-50"
                : "bg-sky-600 text-white hover:bg-sky-700"
            }`}
          >
            {state === "on" ? t.turnOff : busy ? t.turningOn : t.turnOn}
          </button>
        )}
      </div>
      {failed && <p className="mt-2 text-sm text-red-700">{t.failed}</p>}
    </section>
  );
}
