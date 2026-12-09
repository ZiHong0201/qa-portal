import Link from "next/link";
import Form from "next/form";
import type { Session } from "next-auth";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { visibleStudentsWhere } from "@/lib/permissions";
import { visibleParentsWhere } from "@/lib/parent-admin.server";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Every parent account staff can see - a parent with a child in one of their
 * centres - with their children and whether they have verified. Each opens
 * the parent's page, where the account is removed when a family leaves.
 */
export default async function AdminParentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; removed?: string }>;
}) {
  const { q, removed } = await searchParams;
  const session = (await auth()) as Session;
  const [parentsWhere, studentsWhere] = await Promise.all([visibleParentsWhere(session), visibleStudentsWhere(session)]);

  const where: Prisma.UserWhereInput = q
    ? { AND: [parentsWhere, { OR: [{ name: { contains: q } }, { email: { contains: q } }] }] }
    : parentsWhere;
  const parents = await prisma.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    take: 500,
    select: {
      id: true,
      name: true,
      email: true,
      verifiedAt: true,
      createdAt: true,
      // Only the children this person may see are named.
      children: {
        where: { student: studentsWhere },
        orderBy: { createdAt: "asc" },
        select: { student: { select: { id: true, name: true } } },
      },
      _count: { select: { children: true } },
    },
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link href="/admin/students" className="text-sm text-sky-700 hover:underline">
            &larr; Students
          </Link>
          <h1 className="text-2xl font-bold">Parents</h1>
        </div>
      </div>
      <p className="mb-4 text-sm text-gray-600">
        Parents see their children&apos;s progress at their own login. They are added from a student&apos;s page or
        when an account request is approved. When a family leaves, open the parent and remove their account.
      </p>
      {removed && (
        <p className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">Parent account removed.</p>
      )}

      <Form action="/admin/parents" className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-white p-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500" htmlFor="q">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q ?? ""}
            placeholder="Name or email"
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm"
          />
        </div>
        <button className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50">Search</button>
        {q && (
          <Link href="/admin/parents" className="py-1.5 text-sm text-sky-700 hover:underline">
            Clear
          </Link>
        )}
      </Form>

      {parents.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white p-6 text-center text-gray-500">
          {q ? "No parents match." : "No parent accounts yet."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs text-gray-500 uppercase">
              <tr>
                <th className="px-4 py-2 font-medium">Parent</th>
                <th className="px-4 py-2 font-medium">Children</th>
                <th className="px-4 py-2 font-medium">Account</th>
                <th className="px-4 py-2 font-medium">Since</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {parents.map((p) => {
                const hidden = p._count.children - p.children.length;
                return (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2">
                      <Link href={`/admin/parents/${p.id}`} className="font-medium text-sky-700 hover:underline">
                        {p.name || <span className="italic text-gray-500">Name not given yet</span>}
                      </Link>
                      <p className="text-gray-500">{p.email}</p>
                    </td>
                    <td className="px-4 py-2">
                      {p.children.length === 0 && hidden === 0 ? (
                        <span className="text-gray-400">None</span>
                      ) : (
                        <>
                          {p.children.map(({ student: s }, i) => (
                            <span key={s.id}>
                              {i > 0 && ", "}
                              <Link href={`/admin/students/${s.id}`} className="hover:underline">
                                {s.name}
                              </Link>
                            </span>
                          ))}
                          {hidden > 0 && (
                            <span className="text-gray-500">
                              {p.children.length > 0 && ", "}
                              {hidden === 1 ? "1 at another centre" : `${hidden} at other centres`}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {p.verifiedAt ? (
                        <span className="text-green-700">verified</span>
                      ) : (
                        <span className="text-amber-700">not verified yet</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-gray-500">{p.createdAt.toLocaleDateString("en-GB", { timeZone: "Asia/Kuala_Lumpur" })}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
