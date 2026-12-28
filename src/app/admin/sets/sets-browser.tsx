"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  deleteQuestionSet,
  moveQuestionSet,
  toggleQuestionSetActive,
  toggleQuestionSetReleased,
} from "@/lib/actions/questionSets";
import { SubmitButton } from "@/components/submit-button";
import { canEditSubject } from "@/lib/subject-access";
import { formatDue } from "@/lib/deadline";
import { paperLabel, parseExamPaper } from "@/lib/exam-paper";
import { SET_KINDS, SET_KIND_LABEL, setKind, type SetKind } from "@/lib/set-kind";
import { canSwap, inChapterOrder } from "@/lib/set-order";
import { SetsPhoneList } from "./sets-phone-list";
import { SubjectAccessNote } from "./subject-access-note";

export type BrowsableSet = {
  id: string;
  title: string;
  subject: string;
  isActive: boolean;
  isReleased: boolean;
  dueAt: Date | null;
  paper: string | null;
  grades: { grade: string }[];
  _count: { questions: number };
  questions: { _count: { submissions: number } }[];
};

// Sets arrive sorted by position (see /admin/sets/page.tsx), the order the
// staff gave them. Each folder lists them by chapter (lib/set-order), as the
// students' pages do.

const NO_GRADE = "No grade assigned";

// Tailwind's lg: narrower than this - a phone, or a tablet held upright - a
// row has no room for its name beside its buttons, so SetsPhoneList shows
// instead. Asked in script rather than with lg: classes so a folder of 200
// sets is drawn once, not twice; the server only ever draws the subjects.
const WIDE = "(min-width: 64rem)";

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useIsWide() {
  return useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);
}

function FolderGrid({
  items,
  onSelect,
}: {
  items: { label: string; count: number; readOnly?: boolean }[];
  onSelect: (label: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      {items.map(({ label, count, readOnly }) => (
        <button
          key={label}
          type="button"
          onClick={() => onSelect(label)}
          className="flex flex-col items-start gap-1 rounded-xl border border-gray-200 bg-white p-4 text-left hover:border-sky-300 hover:shadow-sm"
        >
          <span className="text-2xl" aria-hidden="true">
            📁
          </span>
          <span className="font-medium">{label}</span>
          <span className="text-sm text-gray-500">
            {count} set{count === 1 ? "" : "s"}
            {readOnly && " · read-only"}
          </span>
        </button>
      ))}
    </div>
  );
}

function Breadcrumb({ crumbs }: { crumbs: { label: string; onClick?: () => void }[] }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1 text-sm text-gray-500 lg:mb-4">
      {crumbs.map((c, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span>/</span>}
          {c.onClick ? (
            <button type="button" onClick={c.onClick} className="py-2.5 text-sky-700 hover:text-sky-700 hover:underline lg:py-0 lg:text-inherit">
              {c.label}
            </button>
          ) : (
            <span className="font-medium text-gray-700">{c.label}</span>
          )}
        </span>
      ))}
    </div>
  );
}

// Past Year, Practice and other sets in one folder, each with its count, so
// none is missed below a long run of another kind.
function KindTabs({
  tabs,
  current,
  onSelect,
}: {
  tabs: { kind: SetKind | null; label: string; count: number }[];
  current: SetKind | null;
  onSelect: (kind: SetKind | null) => void;
}) {
  return (
    <div
      // One even row on a phone, whatever the number of tabs.
      className="mb-4 grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-gray-200/70 p-1 lg:flex lg:flex-wrap lg:gap-2 lg:rounded-none lg:bg-transparent lg:p-0"
      role="group"
      aria-label="Kind of set"
    >
      {tabs.map(({ kind, label, count }) => (
        <button
          key={label}
          type="button"
          aria-pressed={kind === current}
          onClick={() => onSelect(kind)}
          className={`flex flex-col items-center rounded-lg py-1.5 text-sm font-medium lg:block lg:rounded-full lg:border lg:px-4 lg:py-2 ${
            kind === current
              ? "bg-white text-sky-700 shadow-sm lg:border-sky-600 lg:bg-sky-600 lg:text-white lg:shadow-none"
              : "text-gray-700 lg:border-gray-200 lg:bg-white lg:hover:border-sky-300"
          }`}
        >
          {label}{" "}
          <span
            className={`text-xs font-normal lg:text-sm lg:font-medium ${kind === current ? "" : "text-gray-500"}`}
          >
            {count}
          </span>
        </button>
      ))}
    </div>
  );
}

export function SetsBrowser({
  sets,
  editable,
}: {
  sets: BrowsableSet[];
  /** Subjects the viewer may change; null for every subject. */
  editable: string[] | null;
}) {
  const [subject, setSubject] = useState<string | null>(null);
  const [grade, setGrade] = useState<string | null>(null);
  const [pickedKind, setPickedKind] = useState<SetKind | null>(null);
  const wide = useIsWide();

  const subjects = Array.from(new Set(sets.map((s) => s.subject))).sort();

  if (subject === null) {
    return (
      <>
        <SubjectAccessNote editable={editable} />
        <FolderGrid
          items={subjects.map((subj) => ({
            label: subj,
            count: sets.filter((s) => s.subject === subj).length,
            readOnly: !canEditSubject(editable, subj),
          }))}
          onSelect={setSubject}
        />
      </>
    );
  }

  // Inside a subject a phone has room only for what concerns that subject.
  const note = wide ? (
    <SubjectAccessNote editable={editable} />
  ) : (
    !canEditSubject(editable, subject) && (
      <p className="mb-3 rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-600">
        {subject} is read-only for you. Ask the admin if you need it added.
      </p>
    )
  );

  const setsInSubject = sets.filter((s) => s.subject === subject);

  if (grade === null) {
    const grades = Array.from(
      new Set(setsInSubject.flatMap((s) => (s.grades.length ? s.grades.map((g) => g.grade) : [NO_GRADE])))
    ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    return (
      <div>
        {wide && note}
        <Breadcrumb crumbs={[{ label: "All subjects", onClick: () => setSubject(null) }, { label: subject }]} />
        {!wide && note}
        <FolderGrid
          items={grades.map((g) => ({
            label: g,
            count: setsInSubject.filter((s) =>
              g === NO_GRADE ? s.grades.length === 0 : s.grades.some((sg) => sg.grade === g)
            ).length,
          }))}
          onSelect={(g) => {
            setGrade(g);
            setPickedKind(null);
          }}
        />
      </div>
    );
  }

  const folderGrade = grade === NO_GRADE ? null : grade;
  const setsInGrade = inChapterOrder(
    setsInSubject.filter((s) =>
      grade === NO_GRADE ? s.grades.length === 0 : s.grades.some((sg) => sg.grade === grade)
    ),
    () => folderGrade
  );

  const kinds = SET_KINDS.map((k) => ({
    kind: k,
    label: SET_KIND_LABEL[k],
    count: setsInGrade.filter((s) => setKind(s.title) === k).length,
  })).filter((t) => t.count > 0);
  // A folder without the picked kind (say, its last one was renamed) shows all.
  const kind = kinds.length > 1 && kinds.some((t) => t.kind === pickedKind) ? pickedKind : null;
  const shown = kind === null ? setsInGrade : setsInGrade.filter((s) => setKind(s.title) === kind);

  return (
    <div>
      {wide && note}
      <Breadcrumb
        crumbs={[
          {
            label: "All subjects",
            onClick: () => {
              setSubject(null);
              setGrade(null);
            },
          },
          { label: subject, onClick: () => setGrade(null) },
          { label: grade },
        ]}
      />
      {!wide && note}
      {kinds.length > 1 && (
        <KindTabs
          tabs={[{ kind: null, label: "All", count: setsInGrade.length }, ...kinds]}
          current={kind}
          onSelect={setPickedKind}
        />
      )}
      {!wide ? (
        <SetsPhoneList
          sets={shown}
          folderGrade={folderGrade}
          kind={kind}
          mixedKinds={kind === null && kinds.length > 1}
          editable={editable}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((set, index) => {
            const canUp = canSwap(shown[index - 1], set, folderGrade);
            const canDown = canSwap(set, shown[index + 1], folderGrade);
            const submissionCount = set.questions.reduce((n, q) => n + q._count.submissions, 0);
            const canEdit = canEditSubject(editable, set.subject);
            return (
              <li key={set.id} className="rounded-lg border border-gray-200 bg-white p-4">
                <div className="flex items-start justify-between gap-4">
                  {canEdit && shown.length > 1 && (
                    <div className="flex shrink-0 flex-col">
                      <form action={moveQuestionSet.bind(null, set.id, folderGrade, "up", kind)}>
                        <SubmitButton
                          pendingText="…"
                          aria-label={`Move ${set.title} up`}
                          title="Move up"
                          className={`rounded px-1.5 text-gray-500 hover:bg-gray-100 hover:text-sky-700 ${
                            !canUp ? "invisible" : ""
                          }`}
                        >
                          ↑
                        </SubmitButton>
                      </form>
                      <form action={moveQuestionSet.bind(null, set.id, folderGrade, "down", kind)}>
                        <SubmitButton
                          pendingText="…"
                          aria-label={`Move ${set.title} down`}
                          title="Move down"
                          className={`rounded px-1.5 text-gray-500 hover:bg-gray-100 hover:text-sky-700 ${
                            !canDown ? "invisible" : ""
                          }`}
                        >
                          ↓
                        </SubmitButton>
                      </form>
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/sets/${set.id}`} className="font-medium hover:underline">
                      {set.title}
                    </Link>
                    {parseExamPaper(set.paper) && (
                      <span className="ml-2 rounded-full bg-indigo-50 px-2 py-0.5 align-middle text-xs font-medium text-indigo-700">
                        {paperLabel(parseExamPaper(set.paper)!)}
                      </span>
                    )}
                    <p className="text-sm text-gray-500">
                      {set.grades.map((g) => g.grade).join(", ") || "No grades"} · {set.subject} ·{" "}
                      {set._count.questions} question
                      {set._count.questions === 1 ? "" : "s"}
                      {set.dueAt && ` · due ${formatDue(set.dueAt)}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-sm">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${
                        set.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {set.isActive ? "Active" : "Inactive"}
                    </span>
                    {set.isActive && (
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          set.isReleased ? "bg-sky-100 text-sky-700" : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {set.isReleased ? "Released" : "Not released"}
                      </span>
                    )}
                    <Link
                      href={`/admin/sets/${set.id}/results`}
                      className="text-blue-600 hover:underline"
                    >
                      Results
                    </Link>
                    {canEdit ? (
                      <>
                        <Link
                          href={`/admin/sets/${set.id}/edit`}
                          className="text-blue-600 hover:underline"
                        >
                          Edit
                        </Link>
                        <form
                          action={toggleQuestionSetReleased.bind(null, set.id, !set.isReleased)}
                        >
                          <SubmitButton pendingText="..." className="text-blue-600 hover:underline">
                            {set.isReleased ? "Unrelease" : "Release"}
                          </SubmitButton>
                        </form>
                        <form action={toggleQuestionSetActive.bind(null, set.id, !set.isActive)}>
                          <SubmitButton pendingText="..." className="text-blue-600 hover:underline">
                            {set.isActive ? "Deactivate" : "Activate"}
                          </SubmitButton>
                        </form>
                      </>
                    ) : (
                      <span className="text-xs text-gray-400">Read-only</span>
                    )}
                    {canEdit && submissionCount === 0 && (
                      <form action={deleteQuestionSet.bind(null, set.id)}>
                        <SubmitButton pendingText="Deleting…" className="text-red-600 hover:underline">
                          Delete
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {shown.length === 0 && <p className="text-gray-500">No question sets here.</p>}
    </div>
  );
}
