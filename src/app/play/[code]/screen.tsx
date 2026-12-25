// The full-screen coloured page and white card every step of a game sits on.

const TONES = {
  sky: "from-sky-500 to-indigo-600",
  indigo: "from-indigo-600 to-violet-700",
  emerald: "from-emerald-500 to-teal-600",
  rose: "from-rose-500 to-orange-500",
  amber: "from-amber-400 to-orange-500",
  slate: "from-slate-600 to-slate-800",
} as const;

export function Screen({
  tone,
  align = "center",
  children,
}: {
  tone: keyof typeof TONES;
  align?: "center" | "top";
  children: React.ReactNode;
}) {
  return (
    <main
      className={`flex min-h-dvh flex-col bg-gradient-to-b px-4 py-5 transition-colors ${TONES[tone]} ${
        align === "center" ? "justify-center" : ""
      }`}
    >
      <div className="mx-auto w-full max-w-md">{children}</div>
    </main>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl bg-white p-6 text-center shadow-xl">{children}</div>;
}
