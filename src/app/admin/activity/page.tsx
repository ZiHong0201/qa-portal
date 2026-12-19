import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isSuperAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { dayKey, startOfDay, weekStartKey, CHECK_IN_TIME_ZONE } from "@/lib/check-in";
import type { Prisma } from "@/generated/prisma/client";
import { pointsPerSession } from "@/lib/activity.server";

/**
 * The activity log, for the super admin alone: who signed in, who was on each
 * day, and what teachers and admins changed. Written by
 * src/lib/activity.server.ts; filtered here through the address, so a view can
 * be bookmarked or sent on.
 */

const PAGE_SIZE = 100;

const ROLES = [
  { value: "STUDENT", label: "Students" },
  { value: "TEACHER", label: "Teachers" },
  { value: "ADMIN", label: "Admins" },
  { value: "PARENT", label: "Parents" },
];

const KINDS = [
  { value: "changes", label: "Changes by staff" },
  { value: "login", label: "Sign-ins" },
  { value: "visit", label: "Daily visits" },
];

const ROLE_BADGE: Record<string, string> = {
  STUDENT: "bg-blue-50 text-blue-700",
  TEACHER: "bg-amber-50 text-amber-700",
  ADMIN: "bg-purple-50 text-purple-700",
  PARENT: "bg-green-50 text-green-700",
};

const TIME_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: CHECK_IN_TIME_ZONE,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** A YYYY-MM-DD from the address, or undefined if it is not one. */
function dayParam(value: string | undefined): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

function nextDayKey(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

async function distinctActors(where: Prisma.ActivityLogWhereInput): Promise<number> {
  const rows = await prisma.activityLog.groupBy({ by: ["actorId"], where });
  return rows.length;
}

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; kind?: string; who?: string; q?: string; from?: string; to?: string; page?: string }>;
}) {
  // Checked here as well as in the layout, which renders alongside the page.
  if (!(await isSuperAdmin(await auth()))) redirect("/admin");

  const params = await searchParams;
  const role = ROLES.some((r) => r.value === params.role) ? params.role : undefined;
  const kind = KINDS.some((k) => k.value === params.kind) ? params.kind : undefined;
  const who = params.who || undefined;
  const q = params.q?.trim() || undefined;
  const from = dayParam(params.from);
  const to = dayParam(params.to);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const filters: Prisma.ActivityLogWhereInput[] = [];
  if (role) filters.push({ actorRole: role });
  if (kind === "changes") filters.push({ action: { notIn: ["login", "visit"] } });
  else if (kind) filters.push({ action: kind });
  if (who) filters.push({ actorId: who });
  if (q) filters.push({ OR: [{ actorName: { contains: q } }, { summary: { contains: q } }] });
  if (from) filters.push({ createdAt: { gte: startOfDay(from) } });
  if (to) filters.push({ createdAt: { lt: startOfDay(nextDayKey(to)) } });
  const where: Prisma.ActivityLogWhereInput = { AND: filters };

  const today = dayKey();
  const todayStart = startOfDay(today);
  const weekStart = startOfDay(weekStartKey(today));
  // Seven whole days before today began: away all of last week and today.
  const sevenDaysAgo = new Date(todayStart.getTime() - 7 * 24 * 60 * 60_000);
  const onPortal = { action: { in: ["login", "visit"] } };

  const [
    rows,
    total,
    studentsToday,
    studentsWeek,
    signInsToday,
    staffChangesToday,
    studentCount,
    studentsAway,
    staff,
    firstEntry,
  ] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.activityLog.count({ where }),
    distinctActors({ ...onPortal, actorRole: "STUDENT", createdAt: { gte: todayStart } }),
    distinctActors({ ...onPortal, actorRole: "STUDENT", createdAt: { gte: weekStart } }),
    prisma.activityLog.count({ where: { action: "login", createdAt: { gte: todayStart } } }),
    prisma.activityLog.count({
      where: { action: { notIn: ["login", "visit"] }, createdAt: { gte: todayStart } },
    }),
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({
      where: { role: "STUDENT", OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: sevenDaysAgo } }] },
    }),
    prisma.user.findMany({
      where: { role: { in: ["TEACHER", "ADMIN"] } },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.activityLog.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
  ]);
  const sessionPoints = await pointsPerSession(rows);
  // Until the log is a week old, "not seen in 7 days" includes everyone who
  // simply has not come back since it started.
  const trackingSince = firstEntry && firstEntry.createdAt > sevenDaysAgo ? firstEntry.createdAt : null;

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (n: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries({ role, kind, who, q, from, to })) if (v) sp.set(k, v);
    if (n > 1) sp.set("page", String(n));
    const s = sp.toString();
    return s ? `/admin/activity?${s}` : "/admin/activity";
  };
  const filtered = filters.length > 0;

  const tiles = [
    { label: "Students on today", value: studentsToday, note: `of ${studentCount}` },
    { label: "Students on this week", value: studentsWeek, note: "since Monday" },
    { label: "Not seen in 7 days", value: studentsAway,
      note: trackingSince
        ? `counting from ${trackingSince.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: CHECK_IN_TIME_ZONE })}`
        : "students",
    },
    { label: "Sign-ins today", value: signInsToday, note: "everyone" },
    { label: "Staff changes today", value: staffChangesToday, note: "teachers & admins" },
  ];

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Activity</h1>
      <p className="mb-6 text-sm text-gray-500">
        Who has been using the portal, and what teachers and admins have changed. Only you can see this page.
        Times are Malaysian time.
      </p>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-lg border border-gray-200 bg-white p-4">
            <p className="text-xs font-medium text-gray-500">{t.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{t.value}</p>
            <p className="text-xs text-gray-400">{t.note}</p>
          </div>
        ))}
      </div>

      <form method="get" className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-white p-4 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-gray-600">Who</span>
          <select name="role" defaultValue={role ?? ""} className="rounded border border-gray-300 px-2 py-1.5">
            <option value="">Everyone</option>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-gray-600">Person</span>
          <select name="who" defaultValue={who ?? ""} className="rounded border border-gray-300 px-2 py-1.5">
            <option value="">Any</option>
            {/* A student or parent picked by clicking their name in the list. */}
            {who && !staff.some((s) => s.id === who) && (
              <option value={who}>{rows[0]?.actorName ?? "Selected person"}</option>
            )}
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.role === "ADMIN" ? "admin" : "teacher"})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-gray-600">What</span>
          <select name="kind" defaultValue={kind ?? ""} className="rounded border border-gray-300 px-2 py-1.5">
            <option value="">Everything</option>
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-gray-600">From</span>
          <input type="date" name="from" defaultValue={from} className="rounded border border-gray-300 px-2 py-1" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-gray-600">To</span>
          <input type="date" name="to" defaultValue={to} className="rounded border border-gray-300 px-2 py-1" />
        </label>
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-xs font-medium text-gray-600">Search</span>
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Name or what was done"
            className="min-w-48 rounded border border-gray-300 px-2 py-1.5"
          />
        </label>
        <button type="submit" className="rounded bg-gray-900 px-4 py-1.5 font-medium text-white hover:bg-gray-700">
          Filter
        </button>
        {filtered && (
          <Link href="/admin/activity" className="py-1.5 text-gray-500 hover:text-gray-800">
            Clear
          </Link>
        )}
      </form>

      <p className="mb-2 text-sm text-gray-500">
        {total === 0 ? "Nothing yet" : `${total.toLocaleString("en")} ${total === 1 ? "entry" : "entries"}`}
        {filtered ? " matching" : ""}
        {pages > 1 ? ` · page ${page} of ${pages}` : ""}
      </p>

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-2 font-medium">When</th>
              <th className="px-4 py-2 font-medium">Who</th>
              <th className="px-4 py-2 font-medium">What</th>
              <th
                className="px-4 py-2 text-right font-medium"
                title="Points a student earned from this sign-in or visit until their next one, or the end of that day: quiz marks, quiz bot marks and check-in bonuses."
              >
                Points this session
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-gray-400">
                  {filtered
                    ? "Nothing matches these filters."
                    : "Nothing has been recorded yet. Sign-ins, visits and staff changes appear here from now on."}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="whitespace-nowrap px-4 py-2 tabular-nums text-gray-500">{TIME_FORMAT.format(r.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-2">
                  {r.actorId ? (
                    <Link href={`/admin/activity?who=${r.actorId}`} className="font-medium text-gray-900 hover:underline">
                      {r.actorName}
                    </Link>
                  ) : (
                    <span className="font-medium text-gray-900">{r.actorName}</span>
                  )}{" "}
                  <span className={`ml-1 rounded px-1.5 py-0.5 text-xs ${ROLE_BADGE[r.actorRole] ?? "bg-gray-100 text-gray-600"}`}>
                    {r.actorRole.toLowerCase()}
                  </span>
                </td>
                <td className={`px-4 py-2 ${r.action === "login" || r.action === "visit" ? "text-gray-500" : "text-gray-900"}`}>
                  {r.summary}
                </td>
                <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">
                  {sessionPoints.has(r.id) &&
                    (sessionPoints.get(r.id)! > 0 ? (
                      <span className="font-medium text-green-700">+{sessionPoints.get(r.id)}</span>
                    ) : (
                      <span className="text-gray-400">0</span>
                    ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="text-gray-700 hover:underline">← Newer</Link>
          ) : <span />}
          {page < pages ? (
            <Link href={pageHref(page + 1)} className="text-gray-700 hover:underline">Older →</Link>
          ) : <span />}
        </div>
      )}
    </div>
  );
}
