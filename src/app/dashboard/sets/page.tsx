import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { themeFor } from "@/components/subject-art";
import { formatDue } from "@/lib/deadline";
import type { UiLang } from "@/lib/i18n";
import { getUiLang } from "@/lib/i18n.server";
import { setsText } from "@/lib/text/sets";
import { newSetsText } from "@/lib/text/new-sets";
import { newSetsSince } from "@/lib/new-sets";
import { viewerBase } from "@/lib/front-door.server";
import { parseExamPaper, type ExamPaper } from "@/lib/exam-paper";
import { PushHelp } from "@/components/push-notices";
import { PressFeedback } from "@/components/press-feedback";
import { PRESSABLE } from "@/lib/pressable";

// The student's sets, one step at a time: subject, then paper (Paper 1 or
// Paper 2), then for Paper 2 its Bahagian. Each step is its own address
// (?subject=&paper=&section=), so the back button walks back up. A step with
// only one choice is skipped. Rows are a title and one tag: sets in progress
// first, then not started, then done, then those not released yet.

type PaperKey = "P1" | "P2" | "other";
const SECTIONS = ["A", "B", "C"] as const;
type Section = (typeof SECTIONS)[number];
type State = "progress" | "new" | "done" | "soon";
const STATE_ORDER: Record<State, number> = { progress: 0, new: 1, done: 2, soon: 3 };

type Row = {
  id: string;
  title: string;
  subject: string;
  paper: ExamPaper | null;
  state: State;
  answered: number;
  total: number;
  got: number;
  totalMarks: number;
  /** Released lately: tagged New until they start it. */
  isNew: boolean;
  dueAt: Date | null;
};

function paperKey(paper: ExamPaper | null): PaperKey {
  if (paper === "P1") return "P1";
  return paper ? "P2" : "other";
}

function sortRows(rows: Row[]) {
  // Array.sort is stable, so each group keeps the teacher's order.
  return [...rows].sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]);
}

export default async function StudentSetsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; paper?: string; section?: string }>;
}) {
  const params = await searchParams;
  const session = await auth();
  const base = await viewerBase();
  const userId = session!.user.id;
  const lang = await getUiLang();
  const t = setsText[lang];
  const newTag = newSetsText[lang].newTag;
  const now = new Date();
  const newSince = newSetsSince(now);

  const student = await prisma.user.findUnique({
    where: { id: userId },
    select: { grade: true, subjects: { select: { subject: true } } },
  });
  const subjectNames = student?.subjects.map((s) => s.subject) ?? [];

  if (!student?.grade || subjectNames.length === 0) {
    return (
      <div>
        <h1 className="mb-6 text-2xl font-bold">{t.questionSets}</h1>
        <p className="text-gray-500">{t.notSetUp}</p>
      </div>
    );
  }

  const sets = await prisma.questionSet.findMany({
    where: {
      isActive: true,
      grades: { some: { grade: student.grade } },
      subject: { in: subjectNames },
    },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      subject: true,
      paper: true,
      isReleased: true,
      releasedAt: true,
      dueAt: true,
      questions: {
        where: { isActive: true },
        select: {
          points: true,
          submissions: { where: { studentId: userId }, select: { pointsAwarded: true } },
        },
      },
    },
  });

  const rows: Row[] = sets.map((set) => {
    const total = set.questions.length;
    const answered = set.questions.filter((q) => q.submissions.length > 0).length;
    const state: State = !set.isReleased
      ? "soon"
      : total > 0 && answered === total
        ? "done"
        : answered > 0
          ? "progress"
          : "new";
    return {
      id: set.id,
      title: set.title,
      subject: set.subject,
      paper: parseExamPaper(set.paper),
      state,
      answered,
      total,
      got: set.questions.reduce((sum, q) => sum + (q.submissions[0]?.pointsAwarded ?? 0), 0),
      totalMarks: set.questions.reduce((sum, q) => sum + q.points, 0),
      isNew: state === "new" && total > 0 && !!set.releasedAt && set.releasedAt > newSince,
      dueAt: set.dueAt,
    };
  });

  // An unknown ?subject= falls back to the top rather than an empty page. With
  // one subject there is nothing to choose, so it opens straight away.
  const subject =
    params.subject && subjectNames.includes(params.subject)
      ? params.subject
      : subjectNames.length === 1
        ? subjectNames[0]
        : null;

  const href = (q: { subject?: string; paper?: PaperKey; section?: Section }) => {
    const sp = new URLSearchParams();
    if (q.subject) sp.set("subject", q.subject);
    if (q.paper) sp.set("paper", q.paper);
    if (q.section) sp.set("section", q.section);
    const s = sp.toString();
    return `${base}/dashboard/sets${s ? `?${s}` : ""}`;
  };
  const paperName = (p: PaperKey) => (p === "P1" ? t.paper1 : p === "P2" ? t.paper2 : t.otherSets);

  // ---- Top: continue + subjects -------------------------------------------
  if (!subject) {
    // Unfinished sets with a deadline, the most urgent first.
    const due = rows
      .filter((r) => r.dueAt && r.total > 0 && (r.state === "progress" || r.state === "new"))
      .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime())
      .slice(0, 5);
    const inProgress = rows.filter((r) => r.state === "progress").slice(0, 3);
    return (
      <div>
        <PushHelp />
        <h1 className="mb-4 text-2xl font-bold text-sky-950">{t.mySets}</h1>
        {due.length > 0 && (
          <>
            <SectionLabel>{t.dueTitle}</SectionLabel>
            <ul className="mb-6 flex flex-col gap-2">
              {due.map((r) => (
                <SetRow
                  key={r.id}
                  row={r}
                  base={base}
                  t={t}
                  newTag={newTag}
                  bar={themeFor(r.subject).bar}
                  lang={lang}
                  now={now}
                />
              ))}
            </ul>
          </>
        )}
        {inProgress.length > 0 && (
          <>
            <SectionLabel>{t.continueTitle}</SectionLabel>
            <ul className="mb-6 flex flex-col gap-2">
              {inProgress.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`${base}/dashboard/sets/${r.id}`}
                    className={`${PRESSABLE} flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 hover:border-sky-300`}
                  >
                    <PressFeedback />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-sky-900">{r.title}</span>
                      <span className="block text-xs text-sky-700">
                        {r.subject}
                        {r.paper && ` · ${paperName(paperKey(r.paper))}`} · {r.answered}/{r.total}
                      </span>
                    </span>
                    <span aria-hidden="true" className="text-lg text-sky-600">
                      ▶
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <SectionLabel>{t.subjectsTitle}</SectionLabel>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {subjectNames.map((name) => {
            const mine = rows.filter((r) => r.subject === name && r.state !== "soon");
            const done = mine.filter((r) => r.state === "done").length;
            const theme = themeFor(name);
            return (
              <Link
                key={name}
                href={href({ subject: name })}
                className={`${PRESSABLE} block rounded-xl border border-gray-200 bg-white p-4 ${theme.ring}`}
              >
                <PressFeedback />
                <span className={`mb-2 block h-1.5 w-8 rounded-full ${theme.bar}`} aria-hidden="true" />
                <span className="block font-semibold text-gray-900">{name}</span>
                <span className="block text-xs text-gray-500">{t.setsDone(done, mine.length)}</span>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  // ---- Inside a subject ----------------------------------------------------
  const inSubject = rows.filter((r) => r.subject === subject);
  const groups = (["P1", "P2", "other"] as const).filter((p) =>
    inSubject.some((r) => paperKey(r.paper) === p)
  );
  const requested = (["P1", "P2", "other"] as const).find((p) => p === params.paper);
  // One group (say, nothing tagged yet) means there is no paper to choose.
  const paper: PaperKey | null =
    requested && groups.includes(requested) ? requested : groups.length === 1 ? groups[0] : null;

  const crumbs: { label: string; href?: string }[] = [];
  if (subjectNames.length > 1) crumbs.push({ label: t.mySets, href: href({}) });
  crumbs.push({ label: subject, href: paper && groups.length > 1 ? href({ subject }) : undefined });
  if (paper && groups.length > 1) crumbs.push({ label: paperName(paper) });

  if (!paper) {
    const card = (p: "P1" | "P2") => {
      const mine = inSubject.filter((r) => paperKey(r.paper) === p);
      const open = mine.filter((r) => r.state !== "soon");
      const done = open.filter((r) => r.state === "done").length;
      const theme = themeFor(subject);
      return (
        <Link
          key={p}
          href={href({ subject, paper: p })}
          className={`${PRESSABLE} block rounded-2xl border border-gray-200 bg-white p-5 ${theme.ring}`}
        >
          <PressFeedback />
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-2xl font-bold text-gray-900">{paperName(p)}</span>
            <span className="text-sm text-gray-500">{p === "P1" ? t.mcq : t.subjective}</span>
          </span>
          <span className="mt-3 block text-xs text-gray-500">{t.setsCount(done, open.length)}</span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-gray-100">
            <span
              className={`block h-full rounded-full ${theme.bar}`}
              style={{ width: `${open.length ? (done / open.length) * 100 : 0}%` }}
            />
          </span>
        </Link>
      );
    };
    const others = inSubject.filter((r) => paperKey(r.paper) === "other").length;
    return (
      <div>
        <Breadcrumb crumbs={crumbs} />
        <h1 className="mb-4 text-2xl font-bold text-sky-950">{subject}</h1>
        <div className="grid gap-3 sm:grid-cols-2">
          {groups.includes("P1") && card("P1")}
          {groups.includes("P2") && card("P2")}
        </div>
        {others > 0 && (
          <Link
            href={href({ subject, paper: "other" })}
            className={`${PRESSABLE} mt-3 flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-600 hover:bg-gray-50`}
          >
            <PressFeedback />
            <span>{t.otherSets}</span>
            <span className="text-sm text-gray-400">{others} ›</span>
          </Link>
        )}
      </div>
    );
  }

  // ---- A paper's sets (Paper 2: one Bahagian at a time) ----------------------
  let list = inSubject.filter((r) => paperKey(r.paper) === paper);
  let tabs: Section[] = [];
  let section: Section | null = null;
  if (paper === "P2") {
    tabs = SECTIONS.filter((s) => list.some((r) => r.paper === `P2${s}`));
    section = SECTIONS.find((s) => s === params.section && tabs.includes(s)) ?? tabs[0];
    list = list.filter((r) => r.paper === `P2${section}`);
  }

  return (
    <div>
      <Breadcrumb crumbs={crumbs} />
      <h1 className="mb-4 text-2xl font-bold text-sky-950">
        {groups.length > 1 ? paperName(paper) : subject}
      </h1>
      {tabs.length > 1 && (
        <nav className="mb-4 grid grid-flow-col auto-cols-fr gap-1 rounded-xl bg-gray-100 p-1 text-center text-sm">
          {tabs.map((s) => (
            <Link
              key={s}
              href={href({ subject, paper, section: s })}
              replace
              aria-current={s === section ? "page" : undefined}
              className={`${PRESSABLE} rounded-lg py-2 font-medium ${
                s === section ? "bg-white text-sky-900 shadow-sm" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <PressFeedback />
              {t.section(s)}
            </Link>
          ))}
        </nav>
      )}
      {tabs.length === 1 && section && (
        <p className="mb-3 text-sm font-semibold text-sky-700">{t.section(section)}</p>
      )}
      <ul className="flex flex-col gap-2">
        {sortRows(list).map((r) => (
          <SetRow
            key={r.id}
            row={r}
            base={base}
            t={t}
            newTag={newTag}
            bar={themeFor(subject).bar}
            lang={lang}
            now={now}
          />
        ))}
      </ul>
      {list.length === 0 && (
        <p className="text-gray-500">{t.noSets(student.grade, subject)}</p>
      )}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase">{children}</p>;
}

function Breadcrumb({ crumbs }: { crumbs: { label: string; href?: string }[] }) {
  if (crumbs.length < 2) return null;
  return (
    <nav className="mb-1 flex flex-wrap items-center gap-1 text-sm text-gray-500">
      {crumbs.map((c, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span aria-hidden="true">›</span>}
          {c.href ? (
            <Link href={c.href} className="text-sky-600 hover:underline">
              {c.label}
            </Link>
          ) : (
            <span className="font-medium text-gray-800">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

function SetRow({
  row: r,
  base,
  t,
  newTag,
  bar,
  lang,
  now,
}: {
  row: Row;
  base: string;
  t: (typeof setsText)["en"];
  newTag: string;
  bar: string;
  lang: UiLang;
  now: Date;
}) {
  if (r.state === "soon") {
    return (
      <li className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-3">
        <span className="line-clamp-2 min-w-0 text-gray-400">{r.title}</span>
        <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
          {t.soonBadge}
        </span>
      </li>
    );
  }
  const tag =
    r.state === "done"
      ? { text: `${r.got}/${r.totalMarks}`, cls: "bg-green-100 text-green-700" }
      : r.state === "progress"
        ? { text: `${r.answered}/${r.total}`, cls: "bg-sky-100 text-sky-800" }
        : r.isNew
          ? { text: newTag, cls: "bg-emerald-600 text-white" }
          : { text: t.startBadge, cls: "bg-gray-100 text-gray-600" };
  return (
    <li>
      <Link
        href={`${base}/dashboard/sets/${r.id}`}
        className={`${PRESSABLE} flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 hover:border-sky-300`}
      >
        <PressFeedback />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block font-medium text-gray-900">{r.title}</span>
          {r.dueAt && r.state !== "done" && (
            <span
              className={`mt-0.5 block text-xs ${r.dueAt < now ? "font-medium text-red-700" : "text-gray-500"}`}
            >
              {(r.dueAt < now ? t.overdue : t.due)(formatDue(r.dueAt, lang))}
            </span>
          )}
          {r.state === "progress" && (
            <span className="mt-1.5 block h-1 w-28 overflow-hidden rounded-full bg-gray-100">
              <span
                className={`block h-full rounded-full ${bar}`}
                style={{ width: `${(r.answered / r.total) * 100}%` }}
              />
            </span>
          )}
        </span>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${tag.cls}`}>
          {tag.text}
        </span>
      </Link>
    </li>
  );
}
