"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/actions/auth";
import type { CentreOption } from "@/lib/centres";
import { QUEST_MAX_BONUS, QUEST_MAX_TARGET, QUEST_TITLE_MAX_LENGTH } from "@/lib/class-quests";

/** Suggested targets per class, keyed "grade|centreId" ("" for no centre). */
export type Suggestions = Record<string, number>;

export function QuestForm({
  action,
  grades,
  subjects,
  centres,
  allowEveryCentre,
  suggestions,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  grades: string[];
  subjects: string[];
  centres: CentreOption[];
  /** The super admin may set one quest for a grade across every centre. */
  allowEveryCentre: boolean;
  suggestions: Suggestions;
}) {
  const defaultCentre = allowEveryCentre ? "" : (centres[0]?.id ?? "");
  const [grade, setGrade] = useState(grades[0] ?? "");
  const [centreId, setCentreId] = useState(defaultCentre);
  const [typed, setTyped] = useState<string | null>(null);
  // React resets the form after a successful save; the target follows the
  // suggestion again until the teacher types their own.
  const [state, formAction, pending] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await action(prev, formData);
    if (!result.error) {
      // React puts every field back to its default, selects included, so
      // the state behind them has to follow or the suggestion goes stale.
      setTyped(null);
      setGrade(grades[0] ?? "");
      setCentreId(defaultCentre);
    }
    return result;
  }, {});
  const suggested = suggestions[`${grade}|${centreId}`];
  const target = typed ?? (suggested ? String(suggested) : "");

  const input = "w-full rounded-md border border-gray-300 px-3 py-2";

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{state.error}</p>
      )}

      <div className="sm:col-span-2">
        <label className="mb-1 block text-sm font-medium" htmlFor="title">
          Title
        </label>
        <input
          id="title"
          name="title"
          required
          maxLength={QUEST_TITLE_MAX_LENGTH}
          placeholder="e.g. Form 5 revision push"
          className={input}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="grade">
          Grade
        </label>
        <select id="grade" name="grade" value={grade} onChange={(e) => setGrade(e.target.value)} className={input}>
          {grades.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="centreId">
          Centre
        </label>
        <select
          id="centreId"
          name="centreId"
          value={centreId}
          onChange={(e) => setCentreId(e.target.value)}
          className={input}
        >
          {allowEveryCentre && <option value="">Every centre</option>}
          {centres.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="subject">
          Subject
        </label>
        <select id="subject" name="subject" defaultValue="" className={input}>
          <option value="">Any subject</option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="week">
          Week
        </label>
        <select id="week" name="week" defaultValue="this" className={input}>
          <option value="this">This week (ends Sunday)</option>
          <option value="next">Next week</option>
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="target">
          Target (questions answered by the class)
        </label>
        <input
          id="target"
          name="target"
          type="number"
          min={1}
          max={QUEST_MAX_TARGET}
          required
          value={target}
          onChange={(e) => setTyped(e.target.value)}
          className={input}
        />
        <p className="mt-1 text-xs text-gray-500">
          {suggested
            ? `Suggested ${suggested}: a fifth above this class's recent weekly average. With a subject chosen, aim lower.`
            : "No recent activity for this class to suggest from."}
        </p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="bonusPoints">
          Bonus marks for each student who helped
        </label>
        <input
          id="bonusPoints"
          name="bonusPoints"
          type="number"
          min={0}
          max={QUEST_MAX_BONUS}
          defaultValue={30}
          required
          className={input}
        />
        <p className="mt-1 text-xs text-gray-500">
          Spendable in the gift exchange, like check-in bonuses. They don&apos;t move the scoreboard.
        </p>
      </div>

      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Start quest"}
        </button>
      </div>
    </form>
  );
}
