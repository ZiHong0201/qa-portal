// The design of the day behind the pages (lib/seasons), in its two places:
// behind the student's pages, and on the login pages. Decoration only: hidden
// from screen readers, never in the way of a tap, always under the content.

import { useId } from "react";
import type { Look } from "@/lib/seasons";
import { DESIGN_ART, type DesignArt } from "./designs";
import { FestiveStyles, Scatter } from "./scatter";
import { NotWhileAnswering } from "./not-while-answering";

/**
 * The garland along a top edge, repeated to any width. `slim` is two thirds
 * the height, 30px, to fit the margin above a page's heading.
 */
export function Garland({ art, slim = false, className = "" }: { art: React.ReactNode; slim?: boolean; className?: string }) {
  const id = useId();
  return (
    <svg
      aria-hidden
      height="46"
      className={`pointer-events-none absolute top-0 left-0 ${slim ? "w-[154%] origin-top-left scale-[.65]" : "w-full"} ${className}`}
    >
      <defs>
        <pattern id={id} width="160" height="46" patternUnits="userSpaceOnUse">
          {/* Drawn three times over so what crosses a repeat's edge is whole. */}
          {[-160, 0, 160].map((x) => (
            <g key={x} transform={`translate(${x} 0)`}>
              {art}
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="46" fill={`url(#${id})`} />
    </svg>
  );
}

/** One drawing hung on a cord, `cord` px down from the top. */
function Hung({ art, width, cord, className }: { art: NonNullable<DesignArt["hanging"]>; width: number; cord: number; className: string }) {
  return (
    <span className={`festive-swing absolute ${className}`} style={{ width }}>
      <span className="mx-auto block w-px bg-[#C99A2E]/70" style={{ height: cord }} />
      <svg viewBox={`${-art.w / 2} 0 ${art.w} ${art.h}`} width={width} className="block h-auto overflow-visible">
        {art.art}
      </svg>
    </span>
  );
}

function Corners({ art, className, width }: { art: NonNullable<DesignArt["corner"]>; className: string; width: string }) {
  return (
    <>
      <svg viewBox={art.viewBox} className={`absolute bottom-0 left-0 h-auto ${width} ${className}`}>
        {art.art}
      </svg>
      <svg viewBox={art.viewBox} className={`absolute right-0 bottom-0 h-auto ${width} ${className} ${art.mirror ? "-scale-x-100" : ""}`}>
        {art.art}
      </svg>
    </>
  );
}

/**
 * Behind the pages inside the portal, straight after the bar. The layout
 * isolates its stacking and this sits at -z-10, so it shows only in the gaps
 * between the page's cards. Nothing is drawn on the pages where a student
 * answers or plays, so nothing moves at the edge of their eye while they think.
 */
export function PortalBackdrop({ look }: { look: Look }) {
  if (look.key === "plain") return null;
  const art = DESIGN_ART[look.key];
  return (
    <NotWhileAnswering>
      <div aria-hidden className="pointer-events-none relative -z-10 h-0">
        <FestiveStyles />
        <div className="fixed inset-0 overflow-hidden">
          {art.wash && <div className="absolute inset-0 dark:opacity-60" style={{ background: art.wash.page }} />}
          {/* The side margins only exist on a wide screen. */}
          {art.hanging && (
            <div className="hidden lg:block">
              <Hung art={art.hanging} width={44} cord={92} className="left-[max(.5rem,calc(50vw-41rem))] xl:left-[max(1rem,calc(50vw-43rem))]" />
              <Hung art={art.hanging} width={44} cord={92} className="right-[max(.5rem,calc(50vw-41rem))] xl:right-[max(1rem,calc(50vw-43rem))]" />
            </div>
          )}
          {art.corner && <Corners art={art.corner} width="w-28 xl:w-40 2xl:w-56" className="hidden lg:block" />}
          {/* Fainter by night: a gold star passing behind pale words hid them. */}
          <div className="absolute inset-0 dark:opacity-45">
            <Scatter {...art.scatter.page} pictures={look.pictures} move={look.move} seed={20261224} />
          </div>
        </div>
        {/* In the page's own top margin, so it never crosses a word, and it
          scrolls away with the page. */}
        {art.garland && (
          <div className="absolute inset-x-0 top-0 h-[30px] overflow-hidden">
            <Garland art={art.garland} slim />
          </div>
        )}
      </div>
    </NotWhileAnswering>
  );
}

/** Across the top of a login page: over the white band on a phone, over both sides on a wide screen. */
export function LoginGarland({ look, className = "" }: { look: Look; className?: string }) {
  const art = look.key === "plain" ? null : DESIGN_ART[look.key];
  return art?.garland ? <Garland art={art.garland} className={className} /> : null;
}

/** On the coloured side of a login page, behind the form. */
export function LoginBackdrop({ look }: { look: Look }) {
  if (look.key === "plain") return null;
  const art = DESIGN_ART[look.key];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <FestiveStyles />
      {/* Fades in from the edge it shares with the white side, whose curve is
        drawn in the plain colour. */}
      {art.wash && (
        <div
          className="absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,black_30%)] md:[mask-image:linear-gradient(to_right,transparent,black_30%)]"
          style={{ background: art.wash.panel }}
        />
      )}
      {art.hanging && (
        <div className="hidden lg:block">
          <Hung art={art.hanging} width={66} cord={64} className="left-[9%]" />
          <Hung art={art.hanging} width={46} cord={34} className="left-[3%]" />
          <Hung art={art.hanging} width={66} cord={84} className="right-[6%]" />
        </div>
      )}
      {art.corner && <Corners art={art.corner} width="w-28 md:w-36 xl:w-52" className="opacity-95" />}
      <Scatter {...art.scatter.panel} pictures={look.pictures} move={look.move} seed={20261224} />
    </div>
  );
}

/** A small still of a design, for the admin's page. */
export function LookPreview({ look, className = "" }: { look: Look; className?: string }) {
  const art = look.key === "plain" ? null : DESIGN_ART[look.key];
  return (
    <div aria-hidden className={`festive-preview relative isolate overflow-hidden bg-gray-50 ${className}`}>
      {art && (
        <>
          {art.wash && <div className="absolute inset-0 dark:opacity-60" style={{ background: art.wash.page }} />}
          {art.corner && <Corners art={art.corner} width="w-20" className="" />}
          <Scatter {...art.scatter.page} count={14} pictures={look.pictures} move={look.move} seed={7} />
          {art.garland && <Garland art={art.garland} slim />}
        </>
      )}
      {/* A card of the page, so the admin sees it sit in front. */}
      <div className="absolute inset-x-[26%] top-14 bottom-0 rounded-t-xl border border-gray-200 bg-white p-2.5 shadow-sm">
        <div className="h-2 w-2/3 rounded-full bg-sky-200" />
        <div className="mt-2 h-2 w-full rounded-full bg-gray-100" />
        <div className="mt-1.5 h-2 w-4/5 rounded-full bg-gray-100" />
      </div>
    </div>
  );
}
