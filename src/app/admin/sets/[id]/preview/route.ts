import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/permissions";

const readSet = (id: string) =>
  prisma.questionSet.findUnique({
    where: { id },
    select: {
      id: true,
      description: true,
      questions: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          body: true,
          type: true,
          answerMode: true,
          points: true,
          isActive: true,
          diagramUrl: true,
          explanation: true,
          stemId: true,
          partLabel: true,
          stem: { select: { body: true, diagramUrl: true } },
          choices: { orderBy: { order: "asc" }, select: { id: true, text: true, isCorrect: true } },
        },
      },
    },
  });

export type SetPreviewData = NonNullable<Awaited<ReturnType<typeof readSet>>>;

/**
 * A set's questions with their answers, for the reading pane beside the list
 * in /admin/sets. Staff read every subject's sets, as on the set's own page.
 *
 * A route handler is outside the admin layout, so it checks the role itself.
 */
export async function GET(_req: Request, ctx: RouteContext<"/admin/sets/[id]/preview">) {
  if (!isStaff(await auth())) return Response.json({ error: "Forbidden" }, { status: 403 });
  const set = await readSet((await ctx.params).id);
  if (!set) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(set, { headers: { "Cache-Control": "no-store" } });
}
