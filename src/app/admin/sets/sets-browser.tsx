"use client";

import { useState, useSyncExternalStore } from "react";
import { canEditSubject } from "@/lib/subject-access";
import { SET_KINDS, SET_KIND_LABEL, setKind, type SetKind } from "@/lib/set-kind";
import { inChapterOrder } from "@/lib/set-order";
import { gradesIn, NO_GRADE, setsInFolder, subjectsIn, type BrowsableSet } from "./set-folders";
import { SetsDesk } from "./sets-desk";
import { SetsPhoneList } from "./sets-phone-list";
import { SubjectAccessNote } from "./subject-access-note";

// Tailwind's lg: from here up there is room for the chapters, the papers and
// the questions side by side (SetsDesk). Narrower - a phone, or a tablet held
// upright - gets folders and SetsPhoneList. Asked in script rather than with
// lg: classes so a folder of 200 sets is drawn once, not twice.
const WIDE = "(min-width: 64rem)";

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Null on the server and for the first moment here, before the width is known. */
function useIsWide(): boolean | null {
  return useSyncExternalStore<boolean | null>(subscribeWide, () => window.matchMedia(WIDE).matches, () => null);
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
    <div className="mb-2 flex flex-wrap items-center gap-1 text-sm text-gray-500">
      {crumbs.map((c, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span>/</span>}
          {c.onClick ? (
            <button type="button" onClick={c.onClick} className="py-2.5 text-sky-700 hover:text-sky-700 hover:underline">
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
      // One even row, whatever the number of tabs.
      className="mb-4 grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-gray-200/70 p-1"
      role="group"
      aria-label="Kind of set"
    >
      {tabs.map(({ kind, label, count }) => (
        <button
          key={label}
          type="button"
          aria-pressed={kind === current}
          onClick={() => onSelect(kind)}
          className={`flex flex-col items-center rounded-lg py-1.5 text-sm font-medium ${
            kind === current
              ? "bg-white text-sky-700 shadow-sm"
              : "text-gray-700"
          }`}
        >
          {label}{" "}
          <span
            className={`text-xs font-normal ${kind === current ? "" : "text-gray-500"}`}
          >
            {count}
          </span>
        </button>
      ))}
    </div>
  );
}

type Props = {
  sets: BrowsableSet[];
  /** Subjects the viewer may change; null for every subject. */
  editable: string[] | null;
};

export function SetsBrowser(props: Props) {
  const wide = useIsWide();
  if (wide) return <SetsDesk {...props} />;
  return (
    <>
      <div className={wide === null ? "lg:hidden" : undefined}>
        <SetsFolders {...props} />
      </div>
      {wide === null && (
        <div aria-hidden="true" className="-my-4 hidden animate-pulse lg:block">
          <div className="mb-3 h-20 w-1/2 rounded-xl bg-gray-200/70" />
          <div className="h-[60dvh] rounded-xl border border-gray-200 bg-white" />
        </div>
      )}
    </>
  );
}

function SetsFolders({ sets, editable }: Props) {
  const [subject, setSubject] = useState<string | null>(null);
  const [grade, setGrade] = useState<string | null>(null);
  const [pickedKind, setPickedKind] = useState<SetKind | null>(null);

  const subjects = subjectsIn(sets);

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
  const note = !canEditSubject(editable, subject) && (
    <p className="mb-3 rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-600">
      {subject} is read-only for you. Ask the admin if you need it added.
    </p>
  );

  const setsInSubject = sets.filter((s) => s.subject === subject);

  if (grade === null) {
    return (
      <div>
        <Breadcrumb crumbs={[{ label: "All subjects", onClick: () => setSubject(null) }, { label: subject }]} />
        {note}
        <FolderGrid
          items={gradesIn(setsInSubject)}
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
    setsInFolder(setsInSubject, folderGrade),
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
      {note}
      {kinds.length > 1 && (
        <KindTabs
          tabs={[{ kind: null, label: "All", count: setsInGrade.length }, ...kinds]}
          current={kind}
          onSelect={setPickedKind}
        />
      )}
      <SetsPhoneList
        sets={shown}
        folderGrade={folderGrade}
        kind={kind}
        mixedKinds={kind === null && kinds.length > 1}
        editable={editable}
      />
      {shown.length === 0 && <p className="text-gray-500">No question sets here.</p>}
    </div>
  );
}
