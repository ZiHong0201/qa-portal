"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  deleteQuestionSet,
  moveQuestionSet,
  setQuestionSetsReleased,
  toggleQuestionSetActive,
} from "@/lib/actions/questionSets";
import { canEditSubject } from "@/lib/subject-access";
import { formatDue } from "@/lib/deadline";
import { PAPER_GROUPS, paperGroup, paperLabel, parseExamPaper, type PaperGroup } from "@/lib/exam-paper";
import { chapterFolders, type ChapterFolder } from "@/lib/set-chapters";
import { SET_KINDS, SET_KIND_LABEL, setKind, type SetKind } from "@/lib/set-kind";
import { canSwap, inChapterOrder } from "@/lib/set-order";
import { chapterTopic, nameInChapter } from "@/lib/set-title";
import { anchorOf, FloatingMenu, MENU_ITEM, type Anchor } from "./floating-menu";
import { activeQuestions, formsOf, ReleaseDialog } from "./release-dialog";
import { gradesIn, setsInFolder, subjectsIn, type BrowsableSet } from "./set-folders";
import { SetQuestions } from "./set-preview";
import { SubjectAccessNote } from "./subject-access-note";

// /admin/sets on a computer: chapters, one chapter's papers, and the questions
// of the paper picked, side by side, so a teacher reads and releases one paper
// after another without leaving the page. Narrower screens get the folders and
// SetsPhoneList instead (sets-browser.tsx).

type Show = "all" | "waiting" | "released";

/** What is open. Kept in this browser, so coming back from a set's own page lands on the same spot. */
type Place = {
  subject: string | null;
  grade: string | null;
  kind: SetKind | null;
  show: Show;
  chapter: string | null;
  /** One exam paper of the chapter, or null for the whole chapter. */
  paper: PaperGroup | null;
  set: string | null;
};

const PLACE_KEY = "adminSetsPlace";
const START: Place = { subject: null, grade: null, kind: null, show: "all", chapter: null, paper: null, set: null };

function readPlace(): Place {
  try {
    // Whatever no longer exists is replaced where it is used, below.
    return { ...START, ...JSON.parse(localStorage.getItem(PLACE_KEY) ?? "{}") };
  } catch {
    return START;
  }
}

const PAPER: Record<PaperGroup, { name: string; heading: string }> = {
  "1": { name: "Paper 1", heading: "Paper 1 (MCQ)" },
  "2": { name: "Paper 2", heading: "Paper 2 (Subjective)" },
  none: { name: "Not marked", heading: "Not marked Paper 1 or 2" },
};

/** Paper 1's sets, then Paper 2's by Bahagian, as students see them; each keeps its order. */
const byPaper = (sets: BrowsableSet[]) => {
  const place = (s: BrowsableSet) => parseExamPaper(s.paper) ?? "none";
  return [...sets].sort((a, b) => (place(a) < place(b) ? -1 : place(a) > place(b) ? 1 : 0));
};

/** Students can open it. */
const isOut = (set: BrowsableSet) => set.isActive && set.isReleased;

const SHOW: Record<Show, { label: string; has: (set: BrowsableSet) => boolean }> = {
  all: { label: "All", has: () => true },
  waiting: { label: "Not released", has: (set) => !isOut(set) },
  released: { label: "Released", has: isOut },
};

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;

function releasedCount(sets: BrowsableSet[]): string {
  const out = sets.filter(isOut).length;
  return out === 0
    ? `${count(sets.length, "paper")}, none released`
    : out === sets.length
      ? `all ${sets.length} released`
      : `${out} of ${sets.length} released`;
}

function Icon({ d, size = 16, className = "" }: { d: string; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={d} />
    </svg>
  );
}

const ICON = {
  tick: "M5 12.5l4.5 4.5L19 7.5",
  down: "M6 9l6 6 6-6",
  previous: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6L6 18",
};

function DotsButton({ label, onOpen }: { label: string; onOpen: (anchor: Anchor, button: HTMLElement) => void }) {
  return (
    <button
      type="button"
      aria-haspopup="true"
      aria-label={label}
      onClick={(e) => onOpen(anchorOf(e.currentTarget), e.currentTarget)}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-500 hover:bg-gray-200/70"
    >
      <svg viewBox="0 0 24 24" width={18} height={18} fill="currentColor" aria-hidden="true">
        <circle cx="5" cy="12" r="1.9" />
        <circle cx="12" cy="12" r="1.9" />
        <circle cx="19" cy="12" r="1.9" />
      </svg>
    </button>
  );
}

/** One choice out of a few, side by side. */
function Segments<T extends string | null>({
  label,
  options,
  current,
  onSelect,
}: {
  label: string;
  options: { value: T; label: string; count?: number }[];
  current: T;
  onSelect: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-0.5 rounded-lg bg-gray-200/70 p-1">
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          aria-pressed={o.value === current}
          onClick={() => onSelect(o.value)}
          className={`rounded-md px-3 py-1 text-sm whitespace-nowrap ${
            o.value === current ? "bg-white font-semibold text-sky-700 shadow-sm" : "text-gray-700 hover:bg-white/60"
          }`}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={`ml-1.5 text-xs font-normal ${o.value === current ? "" : "text-gray-500"}`}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

function Tick({
  checked,
  some = false,
  label,
  onChange,
}: {
  checked: boolean;
  /** Some of what it stands for is ticked, not all. */
  some?: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <input
      type="checkbox"
      ref={(box) => {
        if (box) box.indeterminate = some && !checked;
      }}
      checked={checked}
      onChange={onChange}
      aria-label={label}
      className="h-4 w-4 shrink-0 cursor-pointer accent-sky-600"
    />
  );
}

const inChapter = (sets: BrowsableSet[], key: string, grade: string | null) =>
  chapterFolders(sets, grade).find((c) => c.key === key)?.sets ?? [];

/**
 * Lets the panes end at the bottom of the window, each scrolling by itself.
 * Each is also `relative`: the text only screen readers get is placed
 * absolutely, and would otherwise stretch the page instead of its pane.
 */
function useFillWindow() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.height = `${Math.max(420, Math.floor(window.innerHeight - top - 16))}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    // A notice above the page can come or go and push the panes down.
    const watch = new ResizeObserver(fit);
    watch.observe(document.body);
    return () => {
      window.removeEventListener("resize", fit);
      watch.disconnect();
    };
  }, []);
  return ref;
}

const PLAIN = "rounded-md border border-gray-300 px-3 py-1.5 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50";

export function SetsDesk({
  sets,
  editable,
}: {
  sets: BrowsableSet[];
  /** Subjects the viewer may change; null for every subject. */
  editable: string[] | null;
}) {
  const [place, setPlace] = useState(readPlace);
  const [ticks, setTicks] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState(false);
  const [subjectMenu, setSubjectMenu] = useState<Anchor | null>(null);
  const [setMenu, setSetMenu] = useState<{ id: string; anchor: Anchor } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<{ text: string; undo?: string[]; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const menuButton = useRef<HTMLElement | null>(null);
  const panes = useFillWindow();
  const openPaper = useRef<HTMLLIElement>(null);
  const openChapter = useRef<HTMLLIElement>(null);

  const go = (next: Partial<Place>) => {
    const now = { ...place, ...next };
    setPlace(now);
    try {
      localStorage.setItem(PLACE_KEY, JSON.stringify(now));
    } catch {
      // A browser that keeps nothing still works, it just starts over.
    }
  };

  const subjects = subjectsIn(sets);
  const mine = subjects.filter((s) => canEditSubject(editable, s));
  const others = subjects.filter((s) => !canEditSubject(editable, s));
  const subject = subjects.find((s) => s === place.subject) ?? mine[0] ?? subjects[0];
  const canEdit = canEditSubject(editable, subject);

  const inSubject = sets.filter((s) => s.subject === subject);
  const grades = gradesIn(inSubject);
  const grade = grades.find((g) => g.label === place.grade) ?? grades[0];
  const folder = inChapterOrder(setsInFolder(inSubject, grade.grade), () => grade.grade);

  // Where a form has more than one exam paper, each chapter lists its own.
  const splitPapers = new Set(folder.map((s) => paperGroup(s.paper))).size > 1;

  const kinds = SET_KINDS.map((k) => ({
    value: k as SetKind | null,
    label: SET_KIND_LABEL[k],
    count: folder.filter((s) => setKind(s.title) === k).length,
  })).filter((k) => k.count > 0);
  const kind = kinds.length > 1 && kinds.some((k) => k.value === place.kind) ? place.kind : null;
  const ofKind = kind === null ? folder : folder.filter((s) => setKind(s.title) === kind);

  const show: Show = place.show in SHOW ? place.show : "all";
  const has = SHOW[show].has;
  const allChapters = chapterFolders(ofKind, grade.grade).map((c) => ({ ...c, sets: byPaper(c.sets) }));
  const listed = allChapters.flatMap((c) => c.sets);
  // The open chapter stays when its last waiting paper has just gone out.
  const chapters = allChapters.filter((c) => c.key === place.chapter || c.sets.some(has));
  const chapter: ChapterFolder<BrowsableSet> | undefined =
    chapters.find((c) => c.key === place.chapter) ?? chapters[0];
  const paper =
    splitPapers && chapter?.key === place.chapter && chapter?.sets.some((s) => paperGroup(s.paper) === place.paper)
      ? place.paper
      : null;
  const inPart = chapter?.sets.filter((s) => paper === null || paperGroup(s.paper) === paper) ?? [];
  const papers = inPart.filter(has);
  const open = inPart.find((s) => s.id === place.set) ?? papers[0];
  const partName = chapter && [chapter.label, paper && PAPER[paper].name].filter(Boolean).join(" · ");

  const at = open ? listed.indexOf(open) : -1;
  const previous = at > 0 ? listed.slice(0, at).findLast(has) : undefined;
  const next = at >= 0 ? listed.slice(at + 1).find(has) : undefined;
  const chapterWith = (set: BrowsableSet) => allChapters.find((c) => c.sets.includes(set));
  // Previous and next can lead out of Paper 1 into Paper 2; the list follows.
  const openSet = (set: BrowsableSet) =>
    go({ chapter: chapterWith(set)?.key ?? null, paper: paper && paperGroup(set.paper), set: set.id });

  /** The heading a paper is listed under, or "" where what is picked already says it all. */
  const headingOf = (set: BrowsableSet) =>
    [
      splitPapers && paper === null && PAPER[paperGroup(set.paper)].heading,
      kind === null && kinds.length > 1 && SET_KIND_LABEL[setKind(set.title)],
    ]
      .filter(Boolean)
      .join(" · ");
  // The headings say which paper; only Paper 2's Bahagian is left to tell.
  const paperNote = (set: BrowsableSet) => {
    const own = parseExamPaper(set.paper);
    if (!own) return null;
    return splitPapers ? (own === "P1" ? null : `Bahagian ${own.slice(2)}`) : paperLabel(own);
  };
  const canMove = (a: BrowsableSet | undefined, b: BrowsableSet | undefined) =>
    a?.paper === b?.paper && canSwap(a, b, grade.grade);

  const canTick = (set: BrowsableSet) => canEdit && set.isActive && !set.isReleased;
  const ticked = folder.filter((s) => ticks.has(s.id) && canTick(s));
  const tickable = papers.filter(canTick);
  const tickedHere = tickable.filter((s) => ticks.has(s.id)).length;

  const openId = open?.id;
  const chapterKey = chapter?.key;
  /** The open chapter, and its open exam paper, if they have papers under the filter about to be picked. */
  const stay = (match: (set: BrowsableSet) => boolean) => {
    const left = chapterKey ? inChapter(folder, chapterKey, grade.grade).filter(match) : [];
    return {
      chapter: left.length > 0 ? (chapterKey ?? null) : null,
      paper: left.some((s) => paperGroup(s.paper) === paper) ? paper : null,
    };
  };

  // In braces: newer Chromes return a promise here, which React would take
  // for the effect's clean-up and crash on calling.
  useEffect(() => {
    openPaper.current?.scrollIntoView({ block: "nearest" });
  }, [openId]);
  useEffect(() => {
    openChapter.current?.scrollIntoView({ block: "nearest" });
  }, [chapterKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 15_000);
    return () => clearTimeout(timer);
  }, [notice]);

  const closeMenus = useCallback(() => {
    setSubjectMenu(null);
    setSetMenu(null);
    setConfirmDelete(false);
    menuButton.current?.focus();
  }, []);

  /** Runs a change to some sets, with their buttons held until the list is fresh. */
  const run = (ids: string[], change: () => Promise<void>) => {
    setBusy(ids);
    startTransition(async () => {
      try {
        await change();
      } catch {
        setAsking(false);
        setNotice({ text: "That did not go through. Check your internet, reload the page and try again.", bad: true });
      }
    });
  };

  const setReleased = (chosen: BrowsableSet[], released: boolean) => {
    const what = chosen.length === 1 ? nameInChapter(chosen[0].title) : `${chosen.length} papers`;
    const forms = formsOf(chosen);
    // The paper being read stays open even when "Not released" stops listing it.
    if (open && chosen.includes(open)) openSet(open);
    run(
      chosen.map((s) => s.id),
      async () => {
        const changed = await setQuestionSetsReleased(chosen.map((s) => s.id), released);
        setAsking(false);
        setTicks(new Set());
        setNotice(
          released
            ? { text: `${what} released to ${forms ? `${forms} ${subject}` : "no"} students`, undo: changed }
            : { text: `${what} locked` }
        );
      }
    );
  };

  const undo = (ids: string[]) =>
    run(ids, async () => {
      await setQuestionSetsReleased(ids, false);
      setNotice({ text: `${count(ids.length, "paper")} locked again` });
    });

  const isBusy = (set: BrowsableSet) => pending && busy.includes(set.id);

  const openSetMenu = (set: BrowsableSet, anchor: Anchor, button: HTMLElement) => {
    menuButton.current = button;
    setSetMenu({ id: set.id, anchor });
  };
  const menuSet = setMenu && listed.find((s) => s.id === setMenu.id);
  const menuAt = menuSet ? listed.indexOf(menuSet) : -1;

  const subjectButton = (name: string) => (
    <button
      key={name}
      type="button"
      aria-current={name === subject || undefined}
      onClick={() => {
        closeMenus();
        if (name === subject) return;
        setTicks(new Set());
        go({ subject: name, kind: null, chapter: null, paper: null, set: null });
      }}
      className={`${MENU_ITEM} justify-between ${name === subject ? "bg-sky-50 font-semibold !text-sky-800" : ""}`}
    >
      {name}
      <span className="text-xs font-normal text-gray-500">
        {count(sets.filter((s) => s.subject === name).length, "set")}
      </span>
    </button>
  );

  return (
    <div className="-my-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="mr-2 text-xl font-bold">Question sets</h1>
        <button
          type="button"
          aria-haspopup="true"
          aria-label={`Subject: ${subject}`}
          onClick={(e) => {
            menuButton.current = e.currentTarget;
            setSubjectMenu(anchorOf(e.currentTarget));
          }}
          className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold hover:border-sky-300"
        >
          {subject}
          <Icon d={ICON.down} className="text-gray-500" />
        </button>
        <Segments
          label="Form"
          options={grades.map((g) => ({ value: g.label, label: g.label, count: g.count }))}
          current={grade.label}
          onSelect={(label) => {
            setTicks(new Set());
            go({ subject, grade: label, chapter: null, paper: null, set: null });
          }}
        />
        {(editable === null || editable.length > 0) && (
          <Link
            href="/admin/sets/new"
            className="ml-auto rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            + New set
          </Link>
        )}
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {kinds.length > 1 ? (
          <Segments
            label="Kind of set"
            options={[{ value: null as SetKind | null, label: "All", count: folder.length }, ...kinds]}
            current={kind}
            onSelect={(value) =>
              go({
                subject,
                grade: grade.label,
                kind: value,
                ...stay((s) => has(s) && (value === null || setKind(s.title) === value)),
                set: null,
              })
            }
          />
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">Show</span>
          <Segments
            label="Show"
            options={(Object.keys(SHOW) as Show[]).map((value) => ({ value, label: SHOW[value].label }))}
            current={show}
            onSelect={(value) =>
              go({
                subject,
                grade: grade.label,
                show: value,
                ...stay((s) => ofKind.includes(s) && SHOW[value].has(s)),
                set: null,
              })
            }
          />
        </div>
      </div>
      {editable?.length === 0 ? (
        <SubjectAccessNote editable={editable} />
      ) : (
        !canEdit && (
          <p className="mb-3 rounded-lg bg-gray-200/70 px-3 py-2 text-sm text-gray-700">
            {subject} is view only for you. Ask the admin if you need it added.
          </p>
        )
      )}

      <div
        ref={panes}
        className="grid grid-cols-[minmax(13rem,2.4fr)_minmax(20rem,3.4fr)_minmax(0,6fr)] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-xl border border-gray-200 bg-white"
      >
        <section aria-label="Chapters" className="flex min-h-0 min-w-0 flex-col border-r border-gray-200">
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-3">
            <h2 className="text-sm font-semibold">Chapters</h2>
            <span className="text-right text-xs text-gray-500">
              {listed.filter(isOut).length} of {listed.length} released
            </span>
          </div>
          <ul className="relative min-h-0 flex-1 overflow-y-auto">
            {chapters.map((c) => {
              const isOpen = c.key === chapterKey;
              const isPicked = isOpen && paper === null;
              const parts = !splitPapers
                ? []
                : PAPER_GROUPS.map((group) => ({
                    group,
                    sets: c.sets.filter((s) => paperGroup(s.paper) === group),
                    picked: isOpen && paper === group,
                  })).filter((p) => p.picked || p.sets.some(has));
              return (
                <li key={c.key} ref={isOpen ? openChapter : undefined} className="border-b border-gray-100">
                  <button
                    type="button"
                    aria-current={isPicked || undefined}
                    onClick={() => go({ subject, grade: grade.label, chapter: c.key, paper: null, set: null })}
                    className={`w-full px-3 py-2 text-left ${isPicked ? "bg-sky-50" : "hover:bg-gray-50"} ${isOpen ? "text-sky-800" : ""}`}
                  >
                    {c.topic && (
                      <span className={`block text-xs font-medium ${isOpen ? "" : "text-gray-500"}`}>{c.label}</span>
                    )}
                    <span className={`block text-sm leading-snug break-words ${isOpen ? "font-semibold" : ""}`}>
                      {c.topic || c.label}
                    </span>
                    <span className={`mt-0.5 block text-xs ${isOpen ? "" : "text-gray-500"}`}>{releasedCount(c.sets)}</span>
                  </button>
                  {parts.length > 0 && (
                    <ul aria-label={`Papers of ${c.label}`} className="pb-1.5">
                      {parts.map((p) => (
                        <li key={p.group}>
                          <button
                            type="button"
                            aria-current={p.picked || undefined}
                            onClick={() =>
                              go({ subject, grade: grade.label, chapter: c.key, paper: p.group, set: null })
                            }
                            className={`flex w-full items-baseline justify-between gap-2 py-1.5 pr-3 pl-6 text-left ${
                              p.picked ? "bg-sky-50 text-sky-800" : "hover:bg-gray-50"
                            }`}
                          >
                            <span className={`text-sm ${p.picked ? "font-semibold" : ""}`}>{PAPER[p.group].name}</span>
                            <span className={`text-xs ${p.picked ? "" : "text-gray-500"}`}>
                              {p.sets.filter(isOut).length} of {p.sets.length} released
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-label="Papers" className="flex min-h-0 min-w-0 flex-col border-r border-gray-200">
          <div className="flex h-12 shrink-0 items-center gap-3 border-b border-gray-200 px-3">
            {tickable.length > 0 && (
              <Tick
                checked={tickedHere === tickable.length}
                some={tickedHere > 0}
                label={`Tick every paper of ${partName} that is not released`}
                onChange={() =>
                  setTicks((was) => {
                    const now = new Set(was);
                    for (const s of tickable) {
                      if (tickedHere === tickable.length) now.delete(s.id);
                      else now.add(s.id);
                    }
                    return now;
                  })
                }
              />
            )}
            <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{partName ?? "Papers"}</h2>
            {chapter && <span className="text-xs text-gray-500">{releasedCount(inPart)}</span>}
          </div>
          {/* The key starts each list at its top. */}
          <ul key={`${subject}|${grade.label}|${chapterKey}|${paper}`} className="relative min-h-0 flex-1 overflow-y-auto">
            {papers.map((set, i) => {
              const isOpen = set.id === openId;
              const heading = headingOf(set);
              const topic = chapterTopic(set.title);
              const forms = set.grades.map((g) => g.grade);
              return (
                <li key={set.id} ref={isOpen ? openPaper : undefined} className="border-b border-gray-100">
                  {heading && (i === 0 || headingOf(papers[i - 1]) !== heading) && (
                    <p className="flex justify-between gap-2 border-b border-gray-100 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-600">
                      {heading}
                      <span className="shrink-0 font-normal text-gray-500">
                        {papers.filter((s) => headingOf(s) === heading).length}
                      </span>
                    </p>
                  )}
                  <div className={`flex items-center gap-1 pr-2 pl-3 ${isOpen ? "bg-sky-50" : "hover:bg-gray-50"}`}>
                    {canEdit && (
                      <span className="mr-2 flex w-4 shrink-0">
                        {canTick(set) && (
                          <Tick
                            checked={ticks.has(set.id)}
                            label={`Tick ${set.title}`}
                            onChange={() =>
                              setTicks((was) => {
                                const now = new Set(was);
                                if (!now.delete(set.id)) now.add(set.id);
                                return now;
                              })
                            }
                          />
                        )}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-current={isOpen || undefined}
                      onClick={() => openSet(set)}
                      className="min-w-0 flex-1 py-2 text-left"
                    >
                      <span
                        className={`block text-sm break-words ${isOpen ? "font-semibold text-sky-800" : "text-gray-900"}`}
                      >
                        {nameInChapter(set.title)}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {[
                          count(set._count.questions, "question"),
                          paperNote(set),
                          forms.length > 1 && formsOf([set]),
                          topic && topic !== chapter?.topic && topic !== nameInChapter(set.title) && topic,
                          set.dueAt && `due ${formatDue(set.dueAt)}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        {set._count.questions > 0 && activeQuestions(set) === 0 && (
                          <span className="font-medium text-amber-700"> · no active questions</span>
                        )}
                      </span>
                    </button>
                    {isBusy(set) ? (
                      <span className="px-2 text-xs text-gray-500">Saving…</span>
                    ) : !set.isActive ? (
                      <span className="px-2 text-xs font-medium text-gray-500">Inactive</span>
                    ) : set.isReleased ? (
                      <span className="flex items-center gap-1 px-2 text-xs font-medium text-sky-700">
                        <Icon d={ICON.tick} size={13} />
                        Released
                      </span>
                    ) : canEdit ? (
                      <button
                        type="button"
                        disabled={pending}
                        aria-label={`Release ${set.title}`}
                        onClick={() => setReleased([set], true)}
                        className="rounded-md border border-amber-500 bg-white px-3 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                      >
                        Release
                      </button>
                    ) : (
                      <span className="px-2 text-xs font-medium text-amber-700">Not released</span>
                    )}
                    {canEdit && <DotsButton label={`More for ${set.title}`} onOpen={(...from) => openSetMenu(set, ...from)} />}
                  </div>
                </li>
              );
            })}
            {papers.length === 0 && (
              <li className="px-3 py-6 text-sm text-gray-500">
                {show === "waiting" && chapter
                  ? "Every paper here is released."
                  : show === "released"
                    ? "Nothing here is released yet."
                    : "No question sets here."}
              </li>
            )}
          </ul>
          {ticked.length > 0 && (
            <div className="flex shrink-0 items-center gap-3 bg-sky-900 px-3 py-2.5 text-sm text-white dark:bg-sky-100 dark:text-sky-950">
              <span className="flex-1 font-semibold">{count(ticked.length, "paper")} ticked</span>
              <button type="button" onClick={() => setTicks(new Set())} className="px-1 hover:underline">
                Clear
              </button>
              <button
                type="button"
                onClick={() => setAsking(true)}
                className="rounded-md bg-amber-500 px-4 py-2 font-semibold text-white hover:bg-amber-600"
              >
                Release {count(ticked.length, "paper")}
              </button>
            </div>
          )}
        </section>

        <section aria-label="Questions" className="flex min-h-0 min-w-0 flex-col">
          {open ? (
            <>
              <div className="shrink-0 border-b border-gray-200 px-5 pt-3 pb-3">
                <div className="flex items-start justify-between gap-4">
                  <p className="min-w-0 text-xs font-medium break-words text-sky-700">
                    {subject} {grade.label} · {chapter?.label}
                    {chapter?.topic && `: ${chapter.topic}`}
                  </p>
                  <div className="flex shrink-0 gap-3 text-xs text-gray-600">
                    <button
                      type="button"
                      disabled={!previous}
                      onClick={() => previous && openSet(previous)}
                      className="flex items-center gap-1 hover:text-sky-700 disabled:opacity-40"
                    >
                      <Icon d={ICON.previous} size={14} />
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={!next}
                      onClick={() => next && openSet(next)}
                      className="flex items-center gap-1 hover:text-sky-700 disabled:opacity-40"
                    >
                      Next paper
                      <Icon d={ICON.next} size={14} />
                    </button>
                  </div>
                </div>
                <h2 className="mt-0.5 text-lg leading-snug font-bold break-words">{nameInChapter(open.title)}</h2>
                <p className="text-sm text-gray-500">
                  {count(open._count.questions, "question")} ·{" "}
                  {parseExamPaper(open.paper) && `${paperLabel(parseExamPaper(open.paper)!)} · `}
                  {!open.isActive
                    ? "Inactive: students don't see it"
                    : open.isReleased
                      ? `Released to ${formsOf([open]) || "no form"}`
                      : "Not released: students see it locked"}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {canEdit &&
                    (!open.isActive ? (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => run([open.id], () => toggleQuestionSetActive(open.id, true))}
                        className={PLAIN}
                      >
                        {isBusy(open) ? "Saving…" : "Activate"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => setReleased([open], !open.isReleased)}
                        className={
                          open.isReleased
                            ? PLAIN
                            : "rounded-md border border-amber-500 bg-amber-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                        }
                      >
                        {isBusy(open) ? "Saving…" : open.isReleased ? "Unrelease" : "Release to students"}
                      </button>
                    ))}
                  <Link href={`/admin/sets/${open.id}/results`} className={PLAIN}>
                    Results
                  </Link>
                  {canEdit && (
                    <Link href={`/admin/sets/${open.id}/edit`} className={PLAIN}>
                      Edit
                    </Link>
                  )}
                  <Link href={`/admin/sets/${open.id}`} className={PLAIN}>
                    Open full page
                  </Link>
                  {canEdit && <DotsButton label={`More for ${open.title}, open now`} onOpen={(...from) => openSetMenu(open, ...from)} />}
                </div>
              </div>
              <div key={open.id} className="@container relative min-h-0 flex-1 overflow-y-auto">
                <SetQuestions setId={open.id} />
              </div>
            </>
          ) : (
            <p className="m-auto px-6 text-center text-sm text-gray-500">Pick a paper to read its questions here.</p>
          )}
        </section>
      </div>

      {subjectMenu && (
        <FloatingMenu anchor={subjectMenu} align="left" label="Subjects" width={260} onClose={closeMenus}>
          {others.length > 0 && mine.length > 0 && (
            <p className="px-3 pt-1.5 pb-1 text-xs font-semibold text-gray-500">Your subjects</p>
          )}
          {mine.map(subjectButton)}
          {others.length > 0 && (
            <p className={`px-3 pt-2.5 pb-1 text-xs font-semibold text-gray-500 ${mine.length > 0 ? "mt-1 border-t border-gray-100" : ""}`}>
              View only
            </p>
          )}
          {others.map(subjectButton)}
        </FloatingMenu>
      )}

      {setMenu && menuSet && (
        <FloatingMenu anchor={setMenu.anchor} align="right" label={`More for ${menuSet.title}`} width={230} onClose={closeMenus}>
          <Link href={`/admin/sets/${menuSet.id}`} className={MENU_ITEM}>
            Open full page
          </Link>
          <Link href={`/admin/sets/${menuSet.id}/results`} className={MENU_ITEM}>
            Results
          </Link>
          <Link href={`/admin/sets/${menuSet.id}/edit`} className={MENU_ITEM}>
            Edit
          </Link>
          {/* The menu stays open after a move, so a set can go several places. */}
          {(["up", "down"] as const).map((direction) => {
            const can =
              direction === "up"
                ? canMove(listed[menuAt - 1], menuSet)
                : canMove(menuSet, listed[menuAt + 1]);
            const canEither = canMove(listed[menuAt - 1], menuSet) || canMove(menuSet, listed[menuAt + 1]);
            return (
              canEither && (
                <button
                  key={direction}
                  type="button"
                  disabled={!can || pending}
                  onClick={() => run([menuSet.id], () => moveQuestionSet(menuSet.id, grade.grade, direction, kind, true))}
                  className={MENU_ITEM}
                >
                  {direction === "up" ? "Move up" : "Move down"}
                </button>
              )
            );
          })}
          <div className="my-1 border-t border-gray-100" />
          {menuSet.isActive && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                closeMenus();
                setReleased([menuSet], !menuSet.isReleased);
              }}
              className={MENU_ITEM}
            >
              {menuSet.isReleased ? "Unrelease" : "Release to students"}
            </button>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              closeMenus();
              run([menuSet.id], () => toggleQuestionSetActive(menuSet.id, !menuSet.isActive));
            }}
            className={MENU_ITEM}
          >
            {menuSet.isActive ? "Deactivate" : "Activate"}
          </button>
          {menuSet.questions.every((q) => q._count.submissions === 0) && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!confirmDelete) return setConfirmDelete(true);
                closeMenus();
                run([menuSet.id], async () => {
                  await deleteQuestionSet(menuSet.id);
                  setNotice({ text: `${nameInChapter(menuSet.title)} deleted` });
                });
              }}
              className={`${MENU_ITEM} ${
                confirmDelete ? "bg-red-600 font-semibold !text-white hover:!bg-red-700 focus-visible:!bg-red-700" : "!text-red-600"
              }`}
            >
              {confirmDelete ? "Delete it and its questions?" : "Delete"}
            </button>
          )}
        </FloatingMenu>
      )}

      {asking && ticked.length > 0 && (
        <ReleaseDialog
          sets={ticked}
          subject={subject}
          chapterLabel={(set) => chapterFolders(folder, grade.grade).find((c) => c.sets.includes(set))?.label ?? ""}
          pending={pending}
          onCancel={() => setAsking(false)}
          onConfirm={() => setReleased(ticked, true)}
        />
      )}

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4">
        {notice && (
          <div
            className={`pointer-events-auto flex items-center gap-4 rounded-xl py-3 pr-3 pl-5 text-sm text-white shadow-lg ${
              notice.bad ? "bg-red-600" : "bg-gray-900 dark:bg-gray-200 dark:text-gray-900"
            }`}
          >
            {notice.text}
            {notice.undo && notice.undo.length > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() => undo(notice.undo!)}
                className="font-semibold text-sky-300 dark:text-sky-700 hover:underline disabled:opacity-50"
              >
                {pending ? "Undoing…" : "Undo"}
              </button>
            )}
            <button type="button" aria-label="Close" onClick={() => setNotice(null)} className="rounded p-1 hover:bg-white/15">
              <Icon d={ICON.close} size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
