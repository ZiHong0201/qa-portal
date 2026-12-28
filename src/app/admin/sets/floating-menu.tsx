"use client";

import { useEffect, useRef } from "react";

/** Where the button that opened a menu is on the screen. */
export type Anchor = { top: number; bottom: number; left: number; right: number };

export function anchorOf(button: HTMLElement): Anchor {
  const { top, bottom, left, right } = button.getBoundingClientRect();
  return { top, bottom, left, right };
}

export const MENU_ITEM =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-gray-900 hover:bg-gray-100 focus-visible:bg-gray-100 disabled:opacity-40";

/**
 * A menu beside the button that opened it, over everything else. Placed on
 * the screen rather than inside its list, whose scrolling would cut it off;
 * the sheet behind it takes the click that closes it.
 */
export function FloatingMenu({
  anchor,
  align,
  label,
  width,
  onClose,
  children,
}: {
  anchor: Anchor;
  align: "left" | "right";
  label: string;
  width: number;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("a, button:not(:disabled)")?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  const upward = anchor.bottom > window.innerHeight * 0.6;
  return (
    <div className="fixed inset-0 z-40">
      <button type="button" tabIndex={-1} aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default" />
      <div
        ref={panel}
        role="group"
        aria-label={label}
        style={{
          width,
          maxHeight: (upward ? anchor.top : window.innerHeight - anchor.bottom) - 16,
          ...(upward ? { bottom: window.innerHeight - anchor.top + 6 } : { top: anchor.bottom + 6 }),
          ...(align === "left" ? { left: anchor.left } : { left: Math.max(8, anchor.right - width) }),
        }}
        className="absolute overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg"
      >
        {children}
      </div>
    </div>
  );
}
