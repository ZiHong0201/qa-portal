import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { feedbackLeftToday, isFeedbackEnabled, myFeedback } from "@/lib/feedback.server";
import { formQuestions } from "@/lib/feedback-questions.server";
import { answerIn, inLang, stars, toFormQuestion, withTeacher } from "@/lib/feedback";
import { dateLocale, type UiLang } from "@/lib/i18n";
import { getUiLang } from "@/lib/i18n.server";
import { feedbackTextFor } from "@/lib/text/feedback";
import { viewerBrand } from "@/lib/brand.server";
import { MarkRepliesSeen } from "@/components/feedback-reply-badge";
import { FeedbackForm, StopQuotingButton } from "./feedback-form";

/** The status chip's colours: Done stands out, the other two are quieter. */
const STATUS_LOOK = {
  SEEN: "bg-gray-100 text-gray-700",
  TRYING: "bg-sky-100 text-sky-800",
  DONE: "bg-emerald-600 text-white",
} as const;

const sentOn = (d: Date, lang: UiLang) =>
  d.toLocaleDateString(dateLocale(lang), { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });

export default async function FeedbackPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [lang, brand] = await Promise.all([getUiLang(), viewerBrand().then((b) => b.key)]);
  const t = feedbackTextFor(lang, brand);

  const [student, sent, remaining, open, questions] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, grade: true } }),
    myFeedback(userId),
    feedbackLeftToday(userId),
    isFeedbackEnabled(),
    formQuestions(),
  ]);

  /** An answer as the student reads it: stars drawn, yes/no in their language. */
  const shown = (a: (typeof sent)[number]["answers"][number]) => {
    if (a.question?.type === "STARS") return stars(Number(a.value));
    if (a.question?.type === "YES_NO") return a.value === "yes" ? t.yes : t.no;
    return answerIn(a, lang);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <MarkRepliesSeen ids={sent.filter((f) => f.replyUnseen).map((f) => f.id)} />
      <h1 className="mb-1 text-2xl font-bold">{t.title}</h1>
      <p className="mb-6 text-sm text-gray-500">{t.intro}</p>

      {/* Closed, the page stays reachable so a student can still see what
          they sent and take back permission to quote it. */}
      {open ? (
        <FeedbackForm
          name={student?.name ?? session!.user.name ?? ""}
          grade={student?.grade ?? null}
          remaining={remaining}
          brand={brand}
          questions={questions.map((q) => toFormQuestion(q, lang, brand))}
        />
      ) : (
        <p className="rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-600">{t.closed}</p>
      )}

      <h2 className="mt-8 mb-3 font-medium">{t.sentHeading}</h2>
      {sent.length === 0 ? (
        <p className="text-sm text-gray-500">{t.nothingYet}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sent.map((f) => (
            <li key={f.id} className="rounded-md border border-gray-200 bg-white px-3 py-2 text-sm">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                {/* Multiple-choice answers read as tags; the rest go under the message. */}
                {f.answers
                  .filter((a) => a.question?.type === "CHOICE")
                  .map((a, i) => (
                    <span key={i} className="rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-800">
                      {answerIn(a, lang)}
                    </span>
                  ))}
                <span className="text-gray-500">{sentOn(f.createdAt, lang)}</span>
                {f.status ? (
                  <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_LOOK[f.status]}`}>
                    {f.status === "DONE" && "✓ "}
                    {t.status[f.status]}
                  </span>
                ) : (
                  f.readAt && (
                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-700">{t.readByTeacher}</span>
                  )
                )}
                {f.replyUnseen && <span className="h-2 w-2 rounded-full bg-red-600" aria-hidden />}
              </div>
              <p className="whitespace-pre-wrap text-gray-800">{f.message}</p>
              {f.answers
                .filter((a) => a.question?.type !== "CHOICE")
                .map((a, i) => (
                  <p key={i} className="mt-1 text-xs text-gray-600">
                    <span className="text-gray-500">
                      {a.question ? withTeacher(inLang(a.question.labelEn, a.question.labelZh, lang), lang, brand) : a.label}:
                    </span>{" "}
                    <span className="whitespace-pre-wrap">{shown(a)}</span>
                  </p>
                ))}
              {(f.rating !== null || f.wouldRecommend !== null) && (
                <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-gray-500">
                  {f.rating !== null && <span className="text-amber-500">{stars(f.rating)}</span>}
                  {f.wouldRecommend !== null && (
                    <span>{f.wouldRecommend ? t.wouldRecommend : t.wouldNotRecommend}</span>
                  )}
                </p>
              )}
              {f.reply && (
                <div className="mt-2 rounded-lg border-l-4 border-sky-700 bg-slate-50 px-3 py-2">
                  <p className="text-xs font-semibold text-sky-900">{t.replied(sentOn(f.repliedAt ?? f.createdAt, lang))}</p>
                  <p className="mt-0.5 whitespace-pre-wrap text-gray-800">{f.reply}</p>
                </div>
              )}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                {f.mayQuote ? (
                  <>
                    {/* The credit line itself stays as stored - it is what the website prints. */}
                    <span>{t.mayBeQuoted(f.creditLine ?? "")}</span>
                    <StopQuotingButton feedbackId={f.id} brand={brand} />
                  </>
                ) : (
                  <span>{t.notForWebsite}</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
