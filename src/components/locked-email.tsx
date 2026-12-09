import type { BrandKey } from "@/lib/brand";

// The account's email on a page reached from an emailed link (/welcome, the
// staff invitation): fixed by the link, so shown as plain text in a grey box
// rather than as an input. A read-only input still looked editable - the
// portal pins every input white (globals.css) and it took the focus ring.
const BOX: Record<BrandKey, string> = {
  mrtan: "rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-slate-600",
  yhideal: "rounded-xl border border-[#C9CFD8] bg-[#EEF0F3] px-3.5 py-2.5 text-[#1B2B4B]",
};

export function LockedEmail({ label, email, theme = "mrtan" }: { label: string; email: string; theme?: BrandKey }) {
  return (
    <div>
      <p className="mb-1 text-sm font-semibold text-slate-700">{label}</p>
      <p className={`${BOX[theme]} break-all`}>
        {email}
      </p>
      {/* Hidden, for password managers: the account the new password is for. */}
      <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
    </div>
  );
}
