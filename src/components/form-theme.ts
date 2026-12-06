import type { BrandKey } from "@/lib/brand";

// The login and request forms' colours, per brand: Mr Tan's sky-to-indigo,
// or YH Ideal's slate-blue. Solid white fields either way: globals.css pins input
// backgrounds with an unlayered rule, which outranks a Tailwind utility, so a
// translucent one would silently render opaque anyway.
export type FormTheme = { field: string; button: string; link: string };

export const FORM_THEMES: Record<BrandKey, FormTheme> = {
  mrtan: {
    field:
      "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 shadow-sm outline-none transition-all placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100",
    button:
      "mt-1 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-4 py-2.5 font-semibold text-white shadow-md transition-all hover:from-sky-500 hover:to-indigo-500 hover:shadow-lg active:scale-[0.98] disabled:opacity-60",
    link: "font-medium text-sky-700 hover:underline",
  },
  // After yhidealacademy.com's pill buttons and soft rounded fields, in the
  // navy and silver of the centre's logo.
  yhideal: {
    field:
      "w-full rounded-xl border border-[#C9CFD8] bg-white px-3.5 py-2.5 text-slate-900 shadow-sm outline-none transition-all placeholder:text-slate-400 focus:border-[#1B2B4B] focus:ring-4 focus:ring-[#1B2B4B]/12",
    button:
      "mt-1 rounded-full bg-[#1B2B4B] px-4 py-2.5 font-semibold text-white shadow-md shadow-[#1B2B4B]/25 transition-all hover:bg-[#2A3E66] active:scale-[0.98] disabled:opacity-60",
    link: "font-semibold text-[#1B2B4B] hover:underline",
  },
};
