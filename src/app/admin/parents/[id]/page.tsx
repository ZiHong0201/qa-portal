import Link from "next/link";
import { notFound } from "next/navigation";
import type { Session } from "next-auth";
import { auth } from "@/auth";
import { getAdminParent } from "@/lib/parent-admin.server";
import { ParentActions, UnlinkChild } from "./parent-actions";

/**
 * One parent account: who they are, their children, and - when the family
 * leaves - removing the account. A parent staff cannot see gets the same 404
 * as one that does not exist.
 */
export default async function AdminParentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = (await auth()) as Session;
  const parent = await getAdminParent(session, id);
  if (!parent) notFound();
  const firstVisibleChild = parent.children.find((c) => c.visible);
  const hidden = parent.children.filter((c) => !c.visible).length;

  return (
    <div className="max-w-3xl">
      <Link href="/admin/parents" className="text-sm text-sky-700 hover:underline">
        &larr; Parents
      </Link>
      <h1 className="mt-1 text-2xl font-bold">
        {parent.name || <span className="italic text-gray-500">Name not given yet</span>}
      </h1>
      <p className="mb-6 text-gray-500">
        {parent.email} ·{" "}
        {parent.verified ? (
          <span className="text-green-700">verified</span>
        ) : (
          <span className="text-amber-700">not verified yet</span>
        )}{" "}
        · parent since {parent.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" })}
      </p>

      <section className="mb-6 rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-2 font-medium">Children</h2>
        {parent.children.length === 0 ? (
          <p className="text-sm text-gray-500">No children are linked any more. This account can see nothing.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {parent.children
              .filter((c) => c.visible)
              .map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div>
                    <Link href={`/admin/students/${c.id}`} className="font-medium text-sky-700 hover:underline">
                      {c.name}
                    </Link>
                    <span className="text-gray-500"> · {[c.grade ?? "No grade", c.centre ?? "No centre"].join(" · ")}</span>
                  </div>
                  <UnlinkChild studentId={c.id} parentId={parent.id} childName={c.name} />
                </li>
              ))}
            {hidden > 0 && (
              <li className="py-2 text-sm text-gray-500">
                {hidden === 1 ? "1 child" : `${hidden} children`} at a centre you cannot see.
              </li>
            )}
          </ul>
        )}
      </section>

      <ParentActions
        parentId={parent.id}
        label={parent.name || parent.email}
        resendFor={!parent.verified && firstVisibleChild ? firstVisibleChild.id : null}
        canRemove={parent.canRemove}
        childCount={parent.children.length}
      />
    </div>
  );
}
