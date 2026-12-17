/** Marks a feature that is still being tried out, e.g. structured questions. */
export function BetaBadge({
  className = "",
  title = "New feature, still being tried out. Tell the admin if something looks wrong.",
}: {
  className?: string;
  /** The hover note; students get their own wording, in their language. */
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 align-middle text-[0.65rem] font-semibold uppercase tracking-wide text-amber-800 ${className}`}
    >
      Beta
    </span>
  );
}
