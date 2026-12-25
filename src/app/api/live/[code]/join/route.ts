import type { NextRequest } from "next/server";
import { auth } from "@/auth";
import { getUiLang } from "@/lib/i18n.server";
import { liveText } from "@/lib/text/live";
import { joinQuiz } from "@/lib/live.server";

/**
 * Join a game with a name. Public; the reply carries the player's token.
 *
 * With `account: true` the player joins as the student this browser is logged
 * in as. Who that is comes from the session alone, never from the request.
 * Guests skip the session check, so a hall of them costs no extra queries.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/live/[code]/join">) {
  const { code } = await ctx.params;
  const lang = await getUiLang();
  if (!/^\d{6}$/.test(code)) {
    return Response.json({ error: liveText[lang].errNoQuiz }, { status: 404 });
  }

  const body = (await req.json().catch(() => null)) as { name?: unknown; account?: unknown } | null;

  let studentId: string | null = null;
  if (body?.account === true) {
    const session = await auth();
    if (session?.user.role !== "STUDENT") {
      return Response.json({ error: liveText[lang].errLoggedOut }, { status: 401 });
    }
    studentId = session.user.id;
  }

  const result = await joinQuiz(code, body?.name, lang, studentId);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });

  const { quizId, participantId, token, name, answers } = result;
  return Response.json(
    { quizId, participantId, token, name, answers, account: studentId !== null },
    { headers: { "Cache-Control": "no-store" } }
  );
}
