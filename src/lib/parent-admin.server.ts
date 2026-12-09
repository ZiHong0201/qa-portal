import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { isSuperAdmin, visibleStudentsWhere } from "@/lib/permissions";
import type { Prisma } from "@/generated/prisma/client";

// Parent accounts as staff see them (/admin/parents). A parent belongs to no
// centre of their own, so staff see a parent through their children: anyone
// with a child in one of their centres. The super admin sees every parent,
// including one left with no children.

/** The parents this person may see, as a filter on User. */
export async function visibleParentsWhere(session: Session): Promise<Prisma.UserWhereInput> {
  if (await isSuperAdmin(session)) return { role: "PARENT" };
  return { role: "PARENT", children: { some: { student: await visibleStudentsWhere(session) } } };
}

export type AdminParent = {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  createdAt: Date;
  children: { id: string; name: string; grade: string | null; centre: string | null; visible: boolean }[];
  /** Whether this person may remove the account: they can see every one of the parent's children. */
  canRemove: boolean;
};

/**
 * One parent with their children, or null when there is none this person may
 * see - which they cannot tell apart, as with students. Children at a centre
 * the viewer cannot see are counted but not named.
 */
export async function getAdminParent(session: Session, parentId: string): Promise<AdminParent | null> {
  const [parent, visibleWhere] = await Promise.all([
    prisma.user.findFirst({
      where: { AND: [{ id: parentId }, await visibleParentsWhere(session)] },
      select: {
        id: true,
        name: true,
        email: true,
        verifiedAt: true,
        createdAt: true,
        children: {
          orderBy: { createdAt: "asc" },
          select: {
            student: { select: { id: true, name: true, grade: true, centre: { select: { name: true } } } },
          },
        },
      },
    }),
    visibleStudentsWhere(session),
  ]);
  if (!parent) return null;
  const ids = parent.children.map((c) => c.student.id);
  const seen = new Set(
    (await prisma.user.findMany({ where: { AND: [{ id: { in: ids } }, visibleWhere] }, select: { id: true } })).map(
      (u) => u.id
    )
  );
  const children = parent.children.map(({ student: s }) => ({
    id: s.id,
    name: s.name,
    grade: s.grade,
    centre: s.centre?.name ?? null,
    visible: seen.has(s.id),
  }));
  return {
    id: parent.id,
    name: parent.name,
    email: parent.email,
    verified: !!parent.verifiedAt,
    createdAt: parent.createdAt,
    children,
    canRemove: children.every((c) => c.visible),
  };
}

/**
 * Removes a parent's account: their login, any unused emailed links, and their
 * links to their children (the children's own accounts are untouched).
 */
export async function removeParent(parentId: string, db: Prisma.TransactionClient | typeof prisma = prisma) {
  await db.passwordResetToken.deleteMany({ where: { userId: parentId } });
  await db.user.delete({ where: { id: parentId } });
}
