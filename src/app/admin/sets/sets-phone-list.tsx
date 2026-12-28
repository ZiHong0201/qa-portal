"use client";

import { useEffect, useRef, useState } from "react";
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
import { SET_KIND_LABEL, setKind, type SetKind } from "@/lib/set-kind";
import { canSwap } from "@/lib/set-order";
import { chapterRuns, setTitleParts, type SetTitleParts } from "@/lib/set-title";
import type { BrowsableSet } from "./set-folders";

// The list of one folder on a phone or an upright tablet, where a set's name
// and its seven buttons and labels do not fit side by side. Sets fold under
// their chapter, and the buttons are in a sheet behind each row's "•••".

function Icon({ d, size = 21, className = "" }: { d: string; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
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
  open: "M4 5h16v14H4zM8 9h8M8 13h5",
  results: "M5 20V10M12 20V4M19 20v-7",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  release: "M4 12l16-8-6 16-3-6z",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  power: "M12 4v8M7 7a7 7 0 1010 0",
  bin: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
};

function StatusPill({ set }: { set: BrowsableSet }) {
  const [label, colour] = !set.isActive
    ? ["Inactive", "bg-gray-100 text-gray-600"]
    : set.isReleased
      ? ["Released", "bg-sky-100 text-sky-700"]
      : ["Not released", "bg-amber-100 text-amber-700"];
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${colour}`}>
      {label}
    </span>
  );
}

const questionCount = (set: BrowsableSet) =>
  `${set._count.questions} question${set._count.questions === 1 ? "" : "s"}`;

function SetRow({
  set,
  name,
  eyebrow,
  canEdit,
  onMenu,
}: {
  set: BrowsableSet;
  name: string;
  eyebrow?: string;
  canEdit: boolean;
  onMenu: (button: HTMLButtonElement) => void;
}) {
  const paper = parseExamPaper(set.paper);
  return (
    <div className="flex items-center gap-1.5 py-2 pr-3 pl-4">
      <Link href={`/admin/sets/${set.id}`} className="min-w-0 flex-1 py-0.5">
        {eyebrow && <span className="block text-xs font-medium text-sky-700">{eyebrow}</span>}
        <span className="block text-[15px] leading-snug font-medium break-words text-gray-900">{name}</span>
        <span className="block text-sm text-gray-500">
          {questionCount(set)}
          {paper && ` · ${paperLabel(paper)}`}
          {set.dueAt && ` · due ${formatDue(set.dueAt)}`}
        </span>
      </Link>
      <StatusPill set={set} />
      {canEdit ? (
        <button
          type="button"
          onClick={(e) => onMenu(e.currentTarget)}
          aria-haspopup="dialog"
          aria-label={`Actions for ${set.title}`}
          className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100 active:scale-95"
        >
          <svg viewBox="0 0 24 24" width={22} height={22} fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.9" />
            <circle cx="12" cy="12" r="1.9" />
            <circle cx="19" cy="12" r="1.9" />
          </svg>
        </button>
      ) : (
        // The one thing a read-only set offers, so it needs no menu.
        <Link
          href={`/admin/sets/${set.id}/results`}
          aria-label={`Results of ${set.title}`}
          className="flex h-11 shrink-0 items-center pl-1 text-sm font-medium text-sky-700"
        >
          Results
        </Link>
      )}
    </div>
  );
}

const TILE =
  "flex items-center justify-center gap-2 rounded-xl bg-gray-100 px-2 py-3 text-sm font-medium text-gray-900 hover:bg-gray-200";

/** Everything that can be done to one set, as finger-sized buttons. */
function ActionSheet({
  set,
  folderGrade,
  kind,
  canUp,
  canDown,
  onClose,
}: {
  set: BrowsableSet;
  folderGrade: string | null;
  kind: SetKind | null;
  /** Whether there is a neighbour in its chapter it can change places with. */
  canUp: boolean;
  canDown: boolean;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    panel.current?.focus();
    // Stop the page behind the sheet scrolling under it.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const hasAnswers = set.questions.some((q) => q._count.submissions > 0);

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        onClick={onClose}
        className="animate-fade-in absolute inset-0 cursor-default bg-black/45"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={`Actions for ${set.title}`}
        tabIndex={-1}
        className="animate-fade-in absolute inset-x-0 bottom-0 mx-auto max-h-[90dvh] max-w-lg overflow-y-auto rounded-t-2xl bg-white px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none"
      >
        <div className="mb-4 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="leading-snug font-semibold break-words text-gray-900">{set.title}</p>
            <p className="mt-1 text-sm text-gray-500">
              {set.grades.map((g) => g.grade).join(", ") || "No grades"} · {questionCount(set)} ·{" "}
              {set.isActive ? "Active" : "Inactive"} · {set.isReleased ? "Released" : "Not released"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-2 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
          >
            <Icon d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>

        <form
          action={async () => {
            await toggleQuestionSetReleased(set.id, !set.isReleased);
            onClose();
          }}
          className="mb-3"
        >
          <SubmitButton
            pendingText={set.isReleased ? "Unreleasing…" : "Releasing…"}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 font-medium ${
              set.isReleased
                ? "border border-gray-300 text-gray-900 hover:bg-gray-50"
                : "bg-amber-500 text-white hover:bg-amber-600"
            }`}
          >
            <Icon d={set.isReleased ? ICON.lock : ICON.release} />
            {set.isReleased ? "Unrelease" : "Release to students"}
          </SubmitButton>
        </form>

        <div className="mb-3 grid grid-cols-3 gap-2">
          {[
            { href: `/admin/sets/${set.id}`, label: "Open", icon: ICON.open },
            { href: `/admin/sets/${set.id}/results`, label: "Results", icon: ICON.results },
            { href: `/admin/sets/${set.id}/edit`, label: "Edit", icon: ICON.edit },
          ].map(({ href, label, icon }) => (
            <Link key={label} href={href} className={`${TILE} flex-col !gap-1`}>
              <Icon d={icon} className="text-sky-700" />
              {label}
            </Link>
          ))}
        </div>

        {/* The sheet stays open after a move, so a set can go several places. */}
        {(canUp || canDown) && (
          <div className="mb-3 grid grid-cols-2 gap-2">
            {(["up", "down"] as const).map((direction) => (
              <form key={direction} action={moveQuestionSet.bind(null, set.id, folderGrade, direction, kind, false)}>
                {!(direction === "up" ? canUp : canDown) ? (
                  <span aria-hidden="true" className={`${TILE} opacity-40 hover:bg-gray-100`}>
                    <Icon d={ICON[direction]} className="text-gray-600" />
                    {direction === "up" ? "Move up" : "Move down"}
                  </span>
                ) : (
                  <SubmitButton pendingText="Moving…" className={`${TILE} w-full`}>
                    <Icon d={ICON[direction]} className="text-gray-600" />
                    {direction === "up" ? "Move up" : "Move down"}
                  </SubmitButton>
                )}
              </form>
            ))}
          </div>
        )}

        <div className="divide-y divide-gray-100 border-t border-gray-100">
          <form
            action={async () => {
              await toggleQuestionSetActive(set.id, !set.isActive);
              onClose();
            }}
          >
            <SubmitButton
              pendingText="Saving…"
              className="flex w-full items-center gap-3 py-3 text-left text-gray-900"
            >
              <Icon d={ICON.power} className="text-gray-600" />
              {set.isActive ? "Deactivate" : "Activate"}
            </SubmitButton>
          </form>
          {!hasAnswers &&
            (confirmDelete ? (
              // Delete sits under a thumb here, so it asks once.
              <div className="py-3">
                <p className="mb-2 text-sm font-medium text-gray-900">Delete this set and its questions?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setConfirmDelete(false)} className={TILE}>
                    Keep it
                  </button>
                  <form
                    action={async () => {
                      await deleteQuestionSet(set.id);
                      onClose();
                    }}
                  >
                    <SubmitButton
                      pendingText="Deleting…"
                      className="w-full rounded-xl bg-red-600 px-2 py-3 text-sm font-medium text-white hover:bg-red-700"
                    >
                      Delete
                    </SubmitButton>
                  </form>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex w-full items-center gap-3 py-3 text-left text-red-600"
              >
                <Icon d={ICON.bin} />
                Delete
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}

export function SetsPhoneList({
  sets,
  folderGrade,
  kind,
  mixedKinds,
  editable,
}: {
  /** The folder's sets, in the order students see them. */
  sets: BrowsableSet[];
  /** The open folder's grade; null for sets with no grade. */
  folderGrade: string | null;
  /** The open tab; null for all. */
  kind: SetKind | null;
  /** Whether sets of more than one kind are listed together. */
  mixedKinds: boolean;
  editable: string[] | null;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [menuId, setMenuId] = useState<string | null>(null);
  const menuButton = useRef<HTMLButtonElement | null>(null);

  const items = chapterRuns(sets, (s) => (mixedKinds ? setKind(s.title) : ""));
  const menuIndex = sets.findIndex((s) => s.id === menuId);

  // "Biology Form 4" is already the folder's name; another course's is not.
  const eyebrow = (parts: SetTitleParts, set: BrowsableSet) => {
    const here = `${set.subject} ${folderGrade ?? ""}`.trim().toLowerCase();
    return parts.course && parts.course.toLowerCase() !== here
      ? `${parts.course} · ${parts.chapter}`
      : parts.chapter;
  };

  const row = (set: BrowsableSet, name: string, label?: string) => (
    <SetRow
      set={set}
      name={name}
      eyebrow={label}
      canEdit={canEditSubject(editable, set.subject)}
      onMenu={(button) => {
        menuButton.current = button;
        setMenuId(set.id);
      }}
    />
  );

  return (
    <>
      <ul className="flex flex-col gap-2.5">
        {items.map((item) => {
          if (!("sets" in item)) {
            const { set, parts } = item;
            return (
              <li key={set.id} className="rounded-xl border border-gray-200 bg-white">
                {parts ? row(set, `${parts.topic}, ${parts.name}`, eyebrow(parts, set)) : row(set, set.title)}
              </li>
            );
          }
          // One chapter alone has nothing to fold away from.
          const isOpen = items.length === 1 || open.has(item.key);
          const released = item.sets.filter((s) => s.isActive && s.isReleased).length;
          return (
            <li
              key={`${item.key}|${item.sets[0].id}`}
              className="overflow-hidden rounded-xl border border-gray-200 bg-white"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setOpen((was) => {
                    const next = new Set(was);
                    if (!next.delete(item.key)) next.add(item.key);
                    return next;
                  })
                }
                className="flex w-full items-center gap-3 py-3 pr-3 pl-4 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-sky-700">
                    {eyebrow(item.parts, item.sets[0])}
                    {mixedKinds && ` · ${SET_KIND_LABEL[setKind(item.sets[0].title)]}`}
                  </span>
                  <span className="block leading-snug font-semibold text-gray-900">{item.parts.topic}</span>
                  <span className="mt-0.5 block text-sm text-gray-500">
                    {item.sets.length} sets ·{" "}
                    {released === 0
                      ? "none released"
                      : released === item.sets.length
                        ? "all released"
                        : `${released} released`}
                  </span>
                </span>
                <Icon d={isOpen ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} size={20} className="text-gray-400" />
              </button>
              {isOpen && (
                <ul>
                  {item.sets.map((set) => (
                    <li key={set.id} className="border-t border-gray-100">
                      {row(set, setTitleParts(set.title)?.name ?? set.title)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {menuIndex >= 0 && (
        <ActionSheet
          key={menuId}
          set={sets[menuIndex]}
          folderGrade={folderGrade}
          kind={kind}
          canUp={canSwap(sets[menuIndex - 1], sets[menuIndex], folderGrade)}
          canDown={canSwap(sets[menuIndex], sets[menuIndex + 1], folderGrade)}
          onClose={() => {
            setMenuId(null);
            menuButton.current?.focus();
          }}
        />
      )}
    </>
  );
}
