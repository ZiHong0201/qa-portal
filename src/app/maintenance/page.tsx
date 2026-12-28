import type { Metadata } from "next";
import { cookies } from "next/headers";
import { BRANDS, type Brand, brandInLook, brandMetadata } from "@/lib/brand";
import { getLook } from "@/lib/seasons.server";
import { FRONT_DOORS, isFrontDoorSlug } from "@/lib/front-door";
import { MAINTENANCE_PATH, SESSION_COOKIES, formatMaintenanceUntil } from "@/lib/maintenance";
import { getMaintenanceState } from "@/lib/maintenance.server";
import { MaintenanceArt } from "@/components/maintenance-art";

// Shown in place of every student and parent page while maintenance mode is on
// (lib/maintenance.ts). The only database reads are the switch, which falls
// back to its last answer if the database is down, and the day's design
// (lib/seasons), which falls back to the calendar's - no session check, no
// brand lookup. The brand comes from the address or the front-door cookie.

function brandOfDoor(door: string | undefined): { slug: string; brand: Brand; path: string } {
  const slug = isFrontDoorSlug(door) ? door : "mrtan";
  return { slug, brand: slug === "yhidealacademy" ? BRANDS.yhideal : BRANDS.mrtan, path: FRONT_DOORS[slug].path };
}

type Props = { searchParams: Promise<{ door?: string }> };

// The icon and name by the address, like the page itself: on a first visit
// there is no front-door cookie yet for the root layout to go by.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { brand } = brandOfDoor((await searchParams).door);
  return { ...brandMetadata(brand), title: "Under maintenance · 系统维护中", robots: { index: false } };
}

export default async function MaintenancePage({ searchParams }: Props) {
  const [{ door }, jar, state] = await Promise.all([searchParams, cookies(), getMaintenanceState()]);
  const { slug, brand, path } = brandOfDoor(door);
  // Signed in, as far as a cookie can tell without asking the database: enough
  // to decide whether to offer the log-out button.
  const signedIn = jar.getAll().some((c) => SESSION_COOKIES.some((name) => c.name.startsWith(name)));
  const until = formatMaintenanceUntil(state.until);
  const on = state.on;
  // The super admin's own words, shown as typed in place of the usual message.
  const reason = on ? state.reason : null;
  const { logo } = brandInLook(brand, (await getLook()).key);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-sky-50 to-white px-5 py-10">
      <div className="w-full max-w-lg rounded-3xl border border-sky-100 bg-white p-6 text-center shadow-sm sm:p-10">
        <div className="mb-4 flex items-center justify-center gap-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- a static file; next/image would ask the server to resize it
            <img src={logo.small} alt={brand.name} width={40} height={40} className="h-10 w-10 rounded-xl" />
          ) : (
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold ${brand.badge}`}>
              {brand.initials}
            </span>
          )}
          <span className="text-left leading-tight">
            <span className="block font-semibold text-sky-950">{brand.name}</span>
            <span className="block text-xs text-gray-500">{brand.sub.en}</span>
          </span>
        </div>

        <MaintenanceArt className="mx-auto mb-6 w-full max-w-xs" />

        <h1 className="text-2xl font-bold text-sky-950">We&apos;re upgrading the portal</h1>
        <p className="mt-1 text-xl font-semibold text-sky-800">平台正在维护升级</p>

        {reason ? (
          <p className="mt-5 whitespace-pre-line break-words text-gray-700">{reason}</p>
        ) : (
          <>
            <p className="mt-5 text-gray-700">
              The portal is closed for a short while so we can make it faster and more reliable. Your marks, points
              and progress are all saved.
            </p>
            <p className="mt-2 text-gray-700">
              我们正在升级平台，让它更快、更稳定。你的分数、积分和学习进度都已安全保存。
            </p>
          </>
        )}

        <div className="mt-6 rounded-2xl bg-sky-50 px-4 py-3 text-sky-900">
          {until ? (
            <>
              <p className="font-semibold">Expected back: {until.en}</p>
              <p className="font-semibold">预计恢复时间：{until.zh}</p>
            </>
          ) : (
            <>
              <p className="font-semibold">We&apos;ll be back soon.</p>
              <p className="font-semibold">我们很快就会回来。</p>
            </>
          )}
        </div>

        <p className="mt-5 text-sm text-gray-500">
          Students and parents don&apos;t need to do anything: just come back later.
          <br />
          学生和家长无需做任何事，请稍后再回来。
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href={path}
            className="rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white hover:bg-sky-700"
          >
            {on ? "Try again · 重试" : "Go to the portal · 进入平台"}
          </a>
          {signedIn && (
            // A plain post to /maintenance/logout, not a server action: see that route.
            <form method="post" action={`${MAINTENANCE_PATH}/logout`}>
              <input type="hidden" name="door" value={slug} />
              <button
                type="submit"
                className="rounded-xl border border-gray-200 px-5 py-2.5 font-semibold text-gray-700 hover:bg-gray-50"
              >
                Log out · 登出
              </button>
            </form>
          )}
        </div>
      </div>

      <a href={`${path}/admin`} className="mt-6 text-xs text-gray-400 hover:text-gray-600">
        Staff sign in
      </a>
    </main>
  );
}
