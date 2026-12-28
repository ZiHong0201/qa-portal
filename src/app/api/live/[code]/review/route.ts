import type { NextRequest } from "next/server";
import { getUiLang } from "@/lib/i18n.server";
import { liveText } from "@/lib/text/live";
import { missedQuestions } from "@/lib/live.server";

/**
 * What a player got wrong, once the game is over. The token says who, so this
 * is a POST: it stays out of addresses, histories and logs.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/live/[code]/review">) {
  const { code } = await ctx.params;
  const lang = await getUiLang();
  if (!/^\d{6}$/.test(code)) {
    return Response.json({ error: liveText[lang].errNoQuiz }, { status: 404 });
  }

  const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
  const result = await missedQuestions(code, body?.token, lang);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json(
    { asked: result.asked, missed: result.missed },
    { headers: { "Cache-Control": "no-store" } }
  );
}
