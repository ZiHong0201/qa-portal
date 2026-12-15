import type { LiveAnnouncement } from "@/lib/announcements.server";
import { Megaphone } from "@/components/marquee";

/**
 * The notices an admin set to show on the login page, so students see them
 * before signing in. A still card rather than the ticker: someone typing a
 * password has time to read. Mr Tan's login cannot scroll, so a long notice
 * scrolls inside the card instead of pushing the form off screen.
 */
export function LoginAnnouncements({
  announcements,
  title,
  className = "",
}: {
  announcements: LiveAnnouncement[];
  title: string;
  className?: string;
}) {
  if (announcements.length === 0) return null;

  return (
    <section
      aria-label={title}
      className={`rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-amber-900 shadow-sm select-text short:py-1.5 ${className}`}
    >
      <p className="flex items-center gap-2 text-sm font-semibold short:hidden">
        <Megaphone />
        {title}
      </p>
      <ul className="mt-1.5 flex max-h-32 flex-col gap-1.5 overflow-y-auto text-sm leading-snug short:mt-0 short:max-h-10 short:text-xs">
        {announcements.map((a) => (
          <li key={a.id} className="break-words whitespace-pre-line">
            {a.message}
          </li>
        ))}
      </ul>
    </section>
  );
}
