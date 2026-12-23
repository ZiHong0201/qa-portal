import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import {
  archiveFeedback,
  markEveryFeedbackRead,
  markFeedbackRead,
  starFeedback,
  switchFeedback,
} from "@/lib/actions/feedback";
import {
  isFeedbackEnabled,
  listFeedback,
  monthlySummary,
  testimonialCount,
  unreadFeedbackCount,
  type FeedbackFilter,
  type FeedbackView,
} from "@/lib/feedback.server";
import { allQuestions } from "@/lib/feedback-questions.server";
import { auth } from "@/auth";
import { currentFeedbackScope, currentVisibleCentreIds, isSuperAdmin } from "@/lib/permissions";
import { getCentres, centresWithin } from "@/lib/centres";
import { brandForCentreName } from "@/lib/brand";
import { isFeedbackStatus, parseChoices, stars } from "@/lib/feedback";
import { ReplyBox } from "./reply-box";

const VIEWS: { value: FeedbackView; label: string }[] = [
  { value: "inbox", label: "Inbox" },
  { value: "waiting", label: "Needs a reply" },
  { value: "starred", label: "Testimonials" },
  { value: "archived", label: "Archived" },
];

const sentAt = (d: Date) =>
  d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
  });

/** An answer as the admin reads it: stars drawn, yes/no capitalised. */
function shown(a: { value: string; question: { type: string } | null }) {
  if (a.question?.type === "STARS") return stars(Number(a.value));
  if (a.question?.type === "YES_NO") return a.value === "yes" ? "Yes" : "No";
  return a.value;
}

const STATUS_TAG = {
  SEEN: { label: "👀 Seen", look: "bg-gray-100 text-gray-700" },
  TRYING: { label: "🛠 Will try", look: "bg-sky-100 text-sky-800" },
  DONE: { label: "✓ Done", look: "bg-emerald-600 text-white" },
} as const;

const monthName = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", timeZone: "Asia/Kuala_Lumpur" });
const monthShort = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", timeZone: "Asia/Kuala_Lumpur" });
const pct = (yes: number, of: number) => (of > 0 ? `${Math.round((yes / of) * 100)}%` : "—");
const daysSince = (d: Date) => Math.floor((Date.now() - d.getTime()) / (24 * 60 * 60 * 1000));

const SMALL_BUTTON ="rounded-md border border-gray-300 px-2.5 py-1 text-xs hover:bg-gray-50";

/** Students' ideas, suggestions and feedback, newest first. */
export default async function FeedbackAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string; a?: string; quote?: string; c?: string; s?: string; n?: string }>;
}) {
  const params = await searchParams;
  const questions = await allQuestions();
  // A filter on each multiple-choice question that students are being asked.
  const choiceQuestions = questions
    .filter((q) => q.type === "CHOICE" && !q.hidden)
    .map((q) => ({ id: q.id, label: q.labelEn, options: parseChoices(q.choices).map((c) => c.en) }));
  const filtered = choiceQuestions.find((q) => q.id === params.q);

  // The centres this admin reads, for the tag on each message and the filter.
  // The filter only shows when there is more than one to choose between.
  const visible = await currentVisibleCentreIds();
  const centres = centresWithin(await getCentres(), visible);
  const centreChoices = [
    ...centres.map((c) => ({ value: c.id, label: c.name })),
    // Students with no centre yet are the super admin's alone.
    ...(visible === null ? [{ value: "none", label: "No centre" }] : []),
  ];
  const pages = Math.min(20, Math.max(1, Number(params.n) || 1));

  // Anything unrecognised in the URL falls back to "no filter" rather than
  // to an empty list that looks like there is no feedback.
  const filter: FeedbackFilter = {
    view: VIEWS.some((v) => v.value === params.view) ? (params.view as FeedbackView) : "inbox",
    answer: filtered && params.a && filtered.options.includes(params.a) ? { questionId: filtered.id, value: params.a } : null,
    quote: params.quote === "yes" ? true : params.quote === "no" ? false : null,
    centre: centreChoices.some((c) => c.value === params.c) ? params.c! : null,
    search: (params.s ?? "").slice(0, 100),
  };

  // A centre's admin reads their own students' messages. The switch and the
  // questions are shared by every centre, so only the super admin changes them.
  const [scope, superAdmin] = await Promise.all([currentFeedbackScope(), auth().then(isSuperAdmin)]);
  const [{ items, more }, unread, starredCount, open, month] = await Promise.all([
    listFeedback(filter, scope, pages),
    unreadFeedbackCount(scope),
    testimonialCount(scope),
    isFeedbackEnabled(),
    monthlySummary(scope),
  ]);
  const asked = questions.filter((q) => !q.hidden);

  // Each filter link keeps the other filters as they are, and starts again
  // from the first page.
  const href = (change: Partial<Record<"view" | "q" | "a" | "quote" | "c" | "s" | "n", string | null>>) => {
    const next = {
      view: filter.view === "inbox" ? null : filter.view,
      q: filter.answer?.questionId ?? null,
      a: filter.answer?.value ?? null,
      quote: filter.quote === null ? null : filter.quote ? "yes" : "no",
      c: filter.centre,
      s: filter.search || null,
      n: null,
      ...change,
    };
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) qs.set(k, v);
    const s = qs.toString();
    return s ? `/admin/feedback?${s}` : "/admin/feedback";
  };
  const pill = (active: boolean) =>
    `rounded-full border px-3 py-1 text-xs font-medium ${
      active ? "border-sky-600 bg-sky-600 text-white" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
    }`;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Student feedback</h1>
        {unread > 0 && (
          <form action={markEveryFeedbackRead}>
            <SubmitButton pendingText="Marking…" className={SMALL_BUTTON}>
              Mark all {unread} read
            </SubmitButton>
          </form>
        )}
      </div>
      <p className="mb-4 text-sm text-gray-500">
        Reply so students see their idea was heard. Star the good ones as testimonials for the website: they are
        credited exactly as the student chose, and a private message cannot be starred.
      </p>

      {/* This month against last, then what still waits for an answer. */}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-xs font-medium text-gray-500">{monthName(month.thisMonth)} rating</p>
          <p className="mt-0.5 text-xl font-bold text-amber-500">
            {month.now.average !== null ? `${month.now.average.toFixed(1)} ★` : "—"}
          </p>
          <p className="text-xs text-gray-500">
            {month.now.ratings} rating{month.now.ratings === 1 ? "" : "s"} · {monthShort(month.lastMonth)}{" "}
            {month.before.average !== null ? month.before.average.toFixed(1) : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-xs font-medium text-gray-500">Would recommend</p>
          <p className="mt-0.5 text-xl font-bold text-sky-900">
            {pct(month.now.recommendYes, month.now.recommendAnswered)}
          </p>
          <p className="text-xs text-gray-500">
            {month.now.recommendYes} of {month.now.recommendAnswered} · {monthShort(month.lastMonth)}{" "}
            {pct(month.before.recommendYes, month.before.recommendAnswered)}
          </p>
        </div>
        <Link
          href={href({ view: "waiting" })}
          className="rounded-xl border border-gray-200 bg-white p-3 hover:border-sky-300"
        >
          <p className="text-xs font-medium text-gray-500">Waiting for a reply</p>
          <p className={`mt-0.5 text-xl font-bold ${month.waiting > 0 ? "text-red-600" : "text-gray-800"}`}>
            {month.waiting}
          </p>
          <p className="text-xs text-gray-500">
            {month.oldestWaiting
              ? `oldest ${daysSince(month.oldestWaiting) === 0 ? "today" : `${daysSince(month.oldestWaiting)} day${daysSince(month.oldestWaiting) === 1 ? "" : "s"}`}`
              : "all answered"}
          </p>
        </Link>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-xs font-medium text-gray-500">Messages this month</p>
          <p className="mt-0.5 text-xl font-bold text-gray-800">{month.messagesNow}</p>
          <p className="text-xs text-gray-500">
            {monthShort(month.lastMonth)} {month.messagesBefore}
          </p>
        </div>
      </div>

      {/* The form's settings, folded away so the messages come first,
          on a phone above all. */}
      <details className="group mb-4 rounded-xl border border-gray-200 bg-white">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-4">
          <span className="text-sm font-medium text-gray-800">⚙ Form settings, questions and downloads</span>
          <span className="text-xs text-gray-500">
            Form is <span className={open ? "font-medium text-green-700" : ""}>{open ? "on" : "off"}</span> ·{" "}
            {asked.length} question{asked.length === 1 ? "" : "s"} · {starredCount} testimonial
            {starredCount === 1 ? "" : "s"} <span className="ml-1 inline-block group-open:rotate-180">▾</span>
          </span>
        </summary>
        <div className="flex flex-col gap-3 border-t border-gray-100 p-4">

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 p-4">
        <div>
          <p className="text-sm font-medium text-gray-800">Questions on the form</p>
          <p className="mt-1 text-xs text-gray-500">
            {asked.length} asked: {asked.map((q) => q.labelEn).join(" · ")}
          </p>
        </div>
        {superAdmin && (
          <Link href="/admin/feedback/questions" className={SMALL_BUTTON}>
            Edit questions
          </Link>
        )}
      </div>

      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
          open ? "border-green-200 bg-green-50" : "border-gray-200 bg-white"
        }`}
      >
        <div>
          <p className="text-sm font-medium text-gray-800">
            Feedback from students is{" "}
            <span className={open ? "text-green-700" : "text-gray-500"}>{open ? "on" : "off"}</span>
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {open
              ? "Students see the Feedback link, the banner at the top of their home page, and the form."
              : "The link, banner and form are hidden, and nothing new can be sent. Students can still see what they sent and stop it being quoted."}
          </p>
        </div>
        {superAdmin && (
        <form action={switchFeedback.bind(null, !open)}>
          <SubmitButton
            pendingText="Saving…"
            className={
              open
                ? SMALL_BUTTON
                : "rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
            }
          >
            {open ? "Turn off" : "Turn on"}
          </SubmitButton>
        </form>
        )}
      </div>

      <div className="rounded-xl border border-gray-200 p-4">
        <p className="text-sm font-medium text-gray-800">Testimonials for the website</p>
        <p className="mt-1 text-xs text-gray-500">
          {starredCount === 0
            ? "Nothing starred yet."
            : `${starredCount} starred. The download has each quote, the credit line the student chose, the date and their star rating - never an email address.`}{" "}
          A student can take back permission at any time; download again before each website update so a withdrawn
          quote comes off.
        </p>
        {starredCount > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="/admin/feedback/export?format=json" className={SMALL_BUTTON}>
              Download JSON
            </a>
            <a href="/admin/feedback/export?format=csv" className={SMALL_BUTTON}>
              Download CSV
            </a>
          </div>
        )}
      </div>

        </div>
      </details>

      <div className="mb-4 flex flex-col gap-2">
        {/* A plain GET form: the search goes in the address with the other filters. */}
        <form action="/admin/feedback" className="flex flex-wrap items-center gap-2">
          {filter.view !== "inbox" && <input type="hidden" name="view" value={filter.view} />}
          {filter.answer && <input type="hidden" name="q" value={filter.answer.questionId} />}
          {filter.answer && <input type="hidden" name="a" value={filter.answer.value} />}
          {filter.quote !== null && <input type="hidden" name="quote" value={filter.quote ? "yes" : "no"} />}
          {filter.centre && <input type="hidden" name="c" value={filter.centre} />}
          <input
            type="search"
            name="s"
            defaultValue={filter.search}
            placeholder="Search name or words"
            className="w-full max-w-xs rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm"
          />
          <button type="submit" className={SMALL_BUTTON}>
            Search
          </button>
          {filter.search && (
            <Link href={href({ s: null })} className="text-xs text-sky-700 hover:underline">
              Clear
            </Link>
          )}
        </form>
        <div className="flex flex-wrap gap-2">
          {VIEWS.map((v) => (
            <Link key={v.value} href={href({ view: v.value === "inbox" ? null : v.value })} className={pill(filter.view === v.value)}>
              {v.label}
            </Link>
          ))}
        </div>
        {choiceQuestions.map((q) => {
          const on = filter.answer?.questionId === q.id;
          return (
            <div key={q.id} className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-gray-500">{q.label}</span>
              <Link href={href({ q: null, a: null })} className={pill(!on)}>
                All
              </Link>
              {q.options.map((o) => (
                <Link key={o} href={href({ q: q.id, a: o })} className={pill(on && filter.answer?.value === o)}>
                  {o}
                </Link>
              ))}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-500">Website:</span>
          <Link href={href({ quote: null })} className={pill(filter.quote === null)}>
            Any
          </Link>
          <Link href={href({ quote: "yes" })} className={pill(filter.quote === true)}>
            Shared
          </Link>
          <Link href={href({ quote: "no" })} className={pill(filter.quote === false)}>
            Private
          </Link>
        </div>
        {centreChoices.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-500">Centre:</span>
            <Link href={href({ c: null })} className={pill(filter.centre === null)}>
              All
            </Link>
            {centreChoices.map((c) => (
              <Link key={c.value} href={href({ c: c.value })} className={pill(filter.centre === c.value)}>
                {c.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-500">Nothing here.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((f) => (
            <li
              key={f.id}
              className={`rounded-lg border bg-white p-4 ${f.readAt ? "border-gray-200" : "border-sky-300 ring-1 ring-sky-100"}`}
            >
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                {!f.readAt && <span className="rounded-full bg-sky-600 px-2 py-0.5 font-medium text-white">New</span>}
                {f.studentId && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-medium ${
                      !f.student?.centre
                        ? "bg-gray-100 text-gray-500"
                        : brandForCentreName(f.student.centre.name).key === "yhideal"
                          ? "bg-[#1B2B4B] text-[#C3CAD5]"
                          : "bg-sky-100 text-sky-800"
                    }`}
                  >
                    {f.student?.centre?.name ?? "No centre"}
                  </span>
                )}
                {f.answers
                  .filter((a) => a.question?.type === "CHOICE")
                  .map((a, i) => (
                    <span key={i} className="rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-700">
                      {a.value}
                    </span>
                  ))}
                {f.starredAt && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">★ Testimonial</span>
                )}
                {f.studentId ? (
                  <Link href={`/admin/students/${f.studentId}`} className="font-medium text-gray-800 hover:underline">
                    {f.studentName}
                  </Link>
                ) : (
                  <span className="font-medium text-gray-800">
                    {f.studentName} <span className="font-normal text-gray-400">(account deleted)</span>
                  </span>
                )}
                {f.studentGrade && <span className="text-gray-500">{f.studentGrade}</span>}
                <span className="text-gray-400">{sentAt(f.createdAt)}</span>
                {isFeedbackStatus(f.status) && (
                  <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_TAG[f.status].look}`}>
                    {STATUS_TAG[f.status].label}
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-sm text-gray-800">{f.message}</p>
              {f.answers
                .filter((a) => a.question?.type !== "CHOICE")
                .map((a, i) => (
                  <p key={i} className="mt-1 text-xs text-gray-600">
                    <span className="text-gray-500">{a.label}:</span>{" "}
                    <span className="whitespace-pre-wrap">{shown(a)}</span>
                  </p>
                ))}
              {(f.rating !== null || f.wouldRecommend !== null) && (
                <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-gray-500">
                  {f.rating !== null && <span className="text-amber-500">{stars(f.rating)}</span>}
                  {f.wouldRecommend !== null && (
                    <span>{f.wouldRecommend ? "Would recommend" : "Would not recommend"}</span>
                  )}
                </p>
              )}
              {f.reply && (
                <div className="mt-2 rounded-lg border-l-4 border-sky-600 bg-slate-50 px-3 py-2 text-sm">
                  <p className="text-xs font-semibold text-sky-800">
                    You replied{f.repliedAt ? ` · ${sentAt(f.repliedAt)}` : ""}
                  </p>
                  <p className="whitespace-pre-wrap text-gray-800">{f.reply}</p>
                </div>
              )}
              {/* Open under anything still waiting for an answer; behind a
                  link once answered, to change it. */}
              {f.reply || f.status ? (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-sky-700 hover:underline">Change reply</summary>
                  <ReplyBox feedbackId={f.id} status={isFeedbackStatus(f.status) ? f.status : null} reply={f.reply} />
                </details>
              ) : (
                !f.archivedAt && <ReplyBox feedbackId={f.id} status={null} reply={null} />
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-gray-500">
                  {f.mayQuote ? (
                    <>
                      May be quoted as <span className="font-medium text-gray-800">&ldquo;{f.creditLine}&rdquo;</span>
                    </>
                  ) : (
                    "Private, not for quoting"
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <form action={markFeedbackRead.bind(null, f.id, !f.readAt)}>
                    <SubmitButton pendingText="Saving…" className={SMALL_BUTTON}>
                      {f.readAt ? "Mark unread" : "Mark read"}
                    </SubmitButton>
                  </form>
                  {f.mayQuote && !f.archivedAt && (
                    <form action={starFeedback.bind(null, f.id, !f.starredAt)}>
                      <SubmitButton
                        pendingText="Saving…"
                        className={
                          f.starredAt
                            ? SMALL_BUTTON
                            : "rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs text-amber-900 hover:bg-amber-100"
                        }
                      >
                        {f.starredAt ? "Unstar" : "★ Star as testimonial"}
                      </SubmitButton>
                    </form>
                  )}
                  <form action={archiveFeedback.bind(null, f.id, !f.archivedAt)}>
                    <SubmitButton pendingText="Saving…" className={SMALL_BUTTON}>
                      {f.archivedAt ? "Unarchive" : "Archive"}
                    </SubmitButton>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {more && (
        <div className="mt-4 text-center">
          <Link href={href({ n: String(pages + 1) })} className={SMALL_BUTTON} scroll={false}>
            Show older messages
          </Link>
        </div>
      )}
    </div>
  );
}
