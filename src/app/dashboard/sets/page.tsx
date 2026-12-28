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
import { inChapterOrder } from "@/lib/set-order";
import { chapterGroups, chapterLabel, setTitleParts } from "@/lib/set-title";

// The student's sets, one step at a time: subject, then paper (Paper 1 or
// Paper 2), then for Paper 2 its Bahagian. Each step is its own address
// (?subject=&paper=&section=), so the back button walks back up. A step with
// only one choice is skipped. The sets themselves fold under their chapter:
// chapters with something to do are open, and everything not released yet is
// in one fold at the end, since a subject can have 180 sets with 5 released.

type PaperKey = "P1" | "P2" | "other";
const SECTIONS = ["A", "B", "C"] as const;
type Section = (typeof SECTIONS)[number];
type State = "progress" | "new" | "done" | "soon";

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

const toDo = (r: Row) => r.state === "progress" || r.state === "new";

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

  const rows: Row[] = inChapterOrder(sets, () => student.grade).map((set) => {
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
      .filter((r) => r.dueAt && r.total > 0 && toDo(r))
      .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime())
      .slice(0, 5);
    // A started set with a deadline is already above.
    const inProgress = rows.filter((r) => r.state === "progress" && !due.includes(r)).slice(0, 3);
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
                  where={whereOf(r, student.grade, true)}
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
                <SetRow
                  key={r.id}
                  row={r}
                  base={base}
                  t={t}
                  newTag={newTag}
                  bar={themeFor(r.subject).bar}
                  lang={lang}
                  now={now}
                  where={whereOf(r, student.grade, true)}
                />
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
                <span className="block font-semibold text-gray-900">{name}</span>
                <span className="block text-xs text-gray-500">
                  {mine.length === 0
                    ? t.nothingYet
                    : done === mine.length
                      ? `✓ ${t.allDone}`
                      : t.toDo(mine.length - done)}
                </span>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-gray-100">
                  <span
                    className={`block h-full rounded-full ${theme.bar}`}
                    style={{ width: `${mine.length ? (done / mine.length) * 100 : 0}%` }}
                  />
                </span>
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
      <ChapterList
        rows={list}
        subject={subject}
        grade={student.grade}
        row={{ base, t, newTag, bar: themeFor(subject).bar, lang, now }}
      />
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

/** The line under a set's name: its subject (outside that subject's own list), chapter and topic. */
function whereOf(r: Row, grade: string | null, withSubject: boolean): string | undefined {
  const parts = setTitleParts(r.title);
  if (!parts) return withSubject ? r.subject : undefined;
  const label = chapterLabel(parts, r.subject, grade);
  return `${withSubject && !label.startsWith(r.subject) ? `${r.subject} · ` : ""}${label} · ${parts.topic}`;
}

const FOLD_SUMMARY =
  "flex cursor-pointer list-none items-center gap-3 px-4 py-3 select-none [&::-webkit-details-marker]:hidden";

function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 text-gray-400 transition-transform group-open/fold:rotate-180"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

type RowProps = Omit<Parameters<typeof SetRow>[0], "row" | "where" | "inFold">;

function ChapterList({
  rows,
  subject,
  grade,
  row,
}: {
  rows: Row[];
  subject: string;
  grade: string;
  row: RowProps;
}) {
  const { t } = row;
  const items = chapterGroups(rows).map((item) =>
    "sets" in item ? item : { key: item.set.id, parts: item.parts, sets: [item.set] }
  );
  const isOpen = (r: Row) => r.state !== "soon";
  const current = items.filter((i) => i.sets.some(isOpen));
  const later = items.filter((i) => !i.sets.some(isOpen));
  // Open where the student is, or else the first chapter with work in it.
  const busy = current.filter((i) => i.sets.some((r) => r.state === "progress" || r.isNew));
  const expanded = new Set(busy.length > 0 ? busy : current.filter((i) => i.sets.some(toDo)).slice(0, 1));

  return (
    <div className="flex flex-col gap-2.5">
      {current.map((item) => {
        const { parts, sets } = item;
        if (sets.length === 1 || !parts) {
          return (
            <ul key={item.key}>
              <SetRow {...row} row={sets[0]} where={whereOf(sets[0], grade, false)} />
            </ul>
          );
        }
        const open = sets.filter(isOpen);
        const done = open.filter((r) => r.state === "done").length;
        const soon = sets.length - open.length;
        return (
          <details
            key={item.key}
            open={expanded.has(item)}
            className="group/fold overflow-hidden rounded-xl border border-gray-200 bg-white"
          >
            <summary className={FOLD_SUMMARY}>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-sky-700">
                  {chapterLabel(parts, subject, grade)}
                </span>
                <span className="block leading-snug font-semibold text-gray-900">{parts.topic}</span>
                <span className={`mt-0.5 block text-xs ${done === open.length ? "font-medium text-green-700" : "text-gray-500"}`}>
                  {done === open.length ? `✓ ${t.allDone}` : t.chapterDone(done, open.length)}
                </span>
              </span>
              <Chevron />
            </summary>
            <ul>
              {open.map((r) => (
                <SetRow key={r.id} {...row} row={r} inFold />
              ))}
              {soon > 0 && (
                <li className="border-t border-gray-100 px-4 py-2.5 text-sm text-gray-500">🔒 {t.moreSoon(soon)}</li>
              )}
            </ul>
          </details>
        );
      })}
      {later.length > 0 && (
        <details
          open={current.length === 0}
          className="group/fold overflow-hidden rounded-xl border border-dashed border-gray-300 bg-gray-50"
        >
          <summary className={FOLD_SUMMARY}>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-gray-600">🔒 {t.comingSoon}</span>
              <span className="mt-0.5 block text-xs text-gray-500">
                {t.setsTotal(later.reduce((n, i) => n + i.sets.length, 0))} · {t.comingSoonHelp}
              </span>
            </span>
            <Chevron />
          </summary>
          <ul>
            {later.map(({ key, parts, sets }) => (
              <li key={key} className="flex items-center justify-between gap-3 border-t border-gray-200 px-4 py-2.5">
                <span className="min-w-0 text-sm text-gray-600">
                  {parts && (
                    <span className="block text-xs text-gray-500">{chapterLabel(parts, subject, grade)}</span>
                  )}
                  {!parts ? sets[0].title : sets.length > 1 ? parts.topic : `${parts.topic}, ${parts.name}`}
                </span>
                {sets.length > 1 && (
                  <span className="shrink-0 text-xs text-gray-500">{t.setsTotal(sets.length)}</span>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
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
  where,
  inFold = false,
}: {
  row: Row;
  base: string;
  t: (typeof setsText)["en"];
  newTag: string;
  bar: string;
  lang: UiLang;
  now: Date;
  /** Its chapter and so on, under the name; its fold says that already. */
  where?: string;
  inFold?: boolean;
}) {
  const tag =
    r.state === "done"
      ? { text: `✓ ${r.got}/${r.totalMarks}`, cls: "bg-green-100 text-green-700" }
      : r.state === "progress"
        ? { text: `${r.answered}/${r.total}`, cls: "bg-sky-100 text-sky-800" }
        : r.isNew
          ? { text: newTag, cls: "bg-emerald-600 text-white" }
          : { text: t.startBadge, cls: "bg-gray-100 text-gray-600" };
  return (
    <li>
      <Link
        href={`${base}/dashboard/sets/${r.id}`}
        className={`${PRESSABLE} flex min-h-12 items-center justify-between gap-3 bg-white px-4 ${
          inFold
            ? "border-t border-gray-100 py-2.5 hover:bg-sky-50"
            : "rounded-xl border border-gray-200 py-3 hover:border-sky-300"
        }`}
      >
        <PressFeedback />
        <span className="min-w-0 flex-1">
          {/* The end of the title is what tells two sets apart, so it goes first. */}
          <span className="block font-medium break-words text-gray-900">
            {setTitleParts(r.title)?.name ?? r.title}
          </span>
          {where && <span className="block truncate text-xs text-gray-500">{where}</span>}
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
