/** Marks a feature that is still being tried out, e.g. structured questions. */
export function BetaBadge({ className = "" }: { className?: string }) {
  return (
    <span
      title="New feature, still being tried out. Tell the admin if something looks wrong."
      className={`inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 align-middle text-[0.65rem] font-semibold uppercase tracking-wide text-amber-800 ${className}`}
    >
      Beta
    </span>
  );
}
