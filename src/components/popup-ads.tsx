"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import type { LivePopupAd } from "@/lib/announcements.server";
import { useUiLang } from "@/components/ui-language";
import { homeText } from "@/lib/text/home";
import { SWIPE_ROW, SwipeControls, useSwipe } from "@/components/swipe-cards";

// Which ads this person has already dismissed, kept in sessionStorage so they
// are shown once on arrival rather than on every page they open. Clearing when
// the tab closes is what makes the next sign-in show them again, and keying by
// user means a different student on the same device still sees them.
function seenKey(userId: string, adId: string) {
  return `popup-seen:${userId}:${adId}`;
}

function hasSeen(userId: string, adId: string) {
  try {
    return sessionStorage.getItem(seenKey(userId, adId)) === "1";
  } catch {
    // Private mode, or storage blocked. Treat as unseen - showing the ad is a
    // better failure than a blank screen where one was expected.
    return false;
  }
}

function markSeen(userId: string, adId: string) {
  try {
    sessionStorage.setItem(seenKey(userId, adId), "1");
  } catch {
    // Nothing to do: the ad closes either way, it just may reappear on the
    // next page load in a browser that refuses to remember.
  }
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit() {
  for (const listener of listeners) listener();
}

/**
 * The images an admin set to pop up after login: a row of cards to swipe
 * through, in the admin's order. Closing puts them all away.
 */
export function PopupAds({ ads, userId }: { ads: LivePopupAd[]; userId: string }) {
  const t = homeText[useUiLang()];
  // A string of one character per ad - "1" seen, "0" not. Read through
  // useSyncExternalStore so the server renders nothing and the client corrects
  // it after hydration, with no mismatch. Returning a plain string keeps the
  // snapshot comparable by value, so React does not re-render in a loop.
  const getSnapshot = useCallback(
    () => ads.map((ad) => (hasSeen(userId, ad.id) ? "1" : "0")).join(""),
    [ads, userId]
  );

  // Every ad counts as seen until the client says otherwise, so nothing flashes
  // up during server render or hydration.
  const getServerSnapshot = useCallback(() => "1".repeat(ads.length), [ads.length]);

  const seen = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const cards = useMemo(() => ads.filter((_, i) => seen[i] === "0"), [ads, seen]);
  const showing = cards.length > 0;
  const several = cards.length > 1;
  const { index, go, track } = useSwipe(cards.length);

  const dismiss = useCallback(() => {
    for (const card of cards) markSeen(userId, card.id);
    emit();
  }, [cards, userId]);

  // Escape closes, matching the nav drawer, and the arrow keys turn the cards.
  // Bound only while they are up.
  useEffect(() => {
    if (!showing) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") dismiss();
      if (e.key === "ArrowLeft") go(index - 1);
      if (e.key === "ArrowRight") go(index + 1);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showing, dismiss, go, index]);

  // The page behind must not scroll while the overlay is up.
  useEffect(() => {
    if (!showing) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [showing]);

  if (!showing) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={cards[index].title ?? t.announcement}
      className="animate-fade-in fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/60 py-4"
      onClick={dismiss}
    >
      {/* Several cards are a little narrower than the row, so the next one
          peeks in at the edge and is plainly there to swipe to. */}
      <div {...track} className={`animate-pop-in w-full max-w-xl ${SWIPE_ROW} ${several ? "gap-3 px-[7%]" : "px-4"}`}>
        {cards.map((ad, i) => (
          <Card
            key={ad.id}
            ad={ad}
            alt={ad.title ?? t.announcement}
            closeLabel={t.close}
            className={several ? "w-full" : "mx-auto w-full max-w-lg"}
            onClose={dismiss}
            // A link opens in a new tab; with more cards to see, these stay.
            onFollow={several ? undefined : dismiss}
            onTurnTo={i === index ? undefined : () => go(i)}
          />
        ))}
      </div>
      <div onClick={(e) => e.stopPropagation()}>
        <SwipeControls count={cards.length} index={index} go={go} tone="dark" />
      </div>
    </div>
  );
}

function Card({
  ad,
  alt,
  closeLabel,
  className,
  onClose,
  onFollow,
  onTurnTo,
}: {
  ad: LivePopupAd;
  alt: string;
  closeLabel: string;
  className: string;
  onClose: () => void;
  onFollow?: () => void;
  /** Set on a card peeking in from the side: a tap brings it to the middle. */
  onTurnTo?: () => void;
}) {
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={ad.imageUrl} alt={alt} draggable={false} className="block max-h-[70vh] w-full object-contain" />
  );

  return (
    <div
      className={`relative shrink-0 snap-center overflow-hidden rounded-2xl bg-white shadow-2xl ${className}`}
      onClickCapture={(e) => {
        if (!onTurnTo) return;
        e.preventDefault();
        e.stopPropagation();
        onTurnTo();
      }}
      // The backdrop closes on click; without this, a click on the card itself
      // would bubble up and close it too.
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="absolute top-2 right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-xl leading-none text-white transition-colors hover:bg-black/70"
      >
        &times;
      </button>

      {ad.linkUrl ? (
        <a href={ad.linkUrl} target="_blank" rel="noopener noreferrer" onClick={onFollow}>
          {image}
        </a>
      ) : (
        image
      )}

      {ad.title && <p className="px-4 py-3 text-center text-sm font-medium text-gray-800">{ad.title}</p>}
    </div>
  );
}
