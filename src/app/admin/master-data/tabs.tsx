import Link from "next/link";

const TABS = [
  { href: "/admin/master-data", label: "General" },
  { href: "/admin/master-data/backgrounds", label: "Backgrounds" },
];

/** The page's heading and its tabs. */
export function MasterDataTabs({ current }: { current: (typeof TABS)[number]["label"] }) {
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Master data</h1>
      <nav aria-label="Master data" className="mb-6 flex gap-1 border-b border-gray-200">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.label === current ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium ${
              t.label === current
                ? "border-sky-600 text-sky-700"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
