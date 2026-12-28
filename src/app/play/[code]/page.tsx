import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isQuestionLanguage } from "@/lib/bilingual";
import { prisma } from "@/lib/prisma";
import { getUiLang } from "@/lib/i18n.server";
import { NAME_MAX_LENGTH, cleanName } from "@/lib/live";
import { viewerBase } from "@/lib/front-door.server";
import { liveText } from "@/lib/text/live";
import { PlayClient } from "./play-client";
import type { Viewer } from "./join-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: liveText[await getUiLang()].metaLive };
}

/** Who is holding the phone, as far as joining a game goes. */
async function getViewer(): Promise<Viewer> {
  const session = await auth();
  if (!session) return { kind: "nobody" };
  // Results are kept for students only. Staff and parents play as guests.
  if (session.user.role !== "STUDENT") return { kind: "other" };
  const name = session.user.name ?? "";
  const kept = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { questionLanguage: true },
  });
  return {
    kind: "student",
    id: session.user.id,
    name,
    questionLanguage: isQuestionLanguage(kept?.questionLanguage) ? kept.questionLanguage : null,
    // What the big screen would show: their name, cut to what a game allows.
    playName: Array.from(cleanName(name)).slice(0, NAME_MAX_LENGTH).join("").trim(),
  };
}

/** A game, reached by scanning the host's QR code or typing its code. Public. */
export default async function PlayCodePage({ params }: PageProps<"/play/[code]">) {
  const { code } = await params;
  if (!/^\d{6}$/.test(code)) notFound();
  const [viewer, base] = await Promise.all([getViewer(), viewerBase()]);
  // The student's own centre's address in full: from the bare /dashboard/live
  // the dashboard layout redirects, and a redirect there in the middle of a
  // click leaves the browser on a blank page, asking again and again.
  return <PlayClient code={code} viewer={viewer} resultsHref={`${base}/dashboard/live`} />;
}
