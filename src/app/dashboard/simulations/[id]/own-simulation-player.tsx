"use client";

import { useEffect, useRef, useState } from "react";

/**
 * One of the portal's own simulations. It is a page of ours, so the frame
 * grows to the height of what is in it and the student scrolls one page,
 * not a page inside a page. The simulation has its own language buttons and
 * follows the portal's Day / Night itself.
 */
export function OwnSimulationPlayer({ title, src }: { title: string; src: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(900);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const h = Math.ceil(entry.target.getBoundingClientRect().height);
      if (h > 200) setHeight(h);
    });
    const watch = () => {
      observer.disconnect();
      const body = el.contentDocument?.body;
      if (body) observer.observe(body);
    };
    // Loaded before the page hydrated, or still loading: either way, once.
    watch();
    el.addEventListener("load", watch);
    return () => {
      el.removeEventListener("load", watch);
      observer.disconnect();
    };
  }, []);

  return (
    <iframe
      ref={frame}
      src={src}
      title={title}
      style={{ height }}
      className="own-simulation block w-full rounded-xl border border-sky-200 bg-white shadow-sm"
    />
  );
}
