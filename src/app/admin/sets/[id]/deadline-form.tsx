import { clearSetDeadline, saveSetDeadline } from "@/lib/actions/questionSets";
import { SubmitButton } from "@/components/submit-button";
import { dateToLocalInput } from "@/lib/announcements";

/** Sets, moves or removes a set's deadline, on the set's own page. */
export function DeadlineForm({ setId, dueAt }: { setId: string; dueAt: Date | null }) {
  const [date, time] = dueAt ? dateToLocalInput(dueAt).split("T") : ["", "23:59"];
  return (
    <div className="mb-3 rounded-md border border-gray-200 bg-white px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {/* Keyed by the saved deadline, so the boxes follow it after a save. */}
        <form
          key={`${date}T${time}`}
          action={saveSetDeadline.bind(null, setId)}
          className="flex flex-wrap items-center gap-2"
        >
          <label htmlFor="dueDate" className="font-medium">
            Deadline
          </label>
          <input
            id="dueDate"
            name="dueDate"
            type="date"
            required
            defaultValue={date}
            className="rounded-md border border-gray-300 px-2 py-1"
          />
          <input
            name="dueTime"
            type="time"
            required
            aria-label="Deadline time"
            defaultValue={time}
            className="rounded-md border border-gray-300 px-2 py-1"
          />
          <SubmitButton
            pendingText="Saving…"
            className="rounded-md bg-sky-600 px-3 py-1 text-white hover:bg-sky-700"
          >
            {dueAt ? "Change deadline" : "Set deadline"}
          </SubmitButton>
        </form>
        {dueAt && (
          <form action={clearSetDeadline.bind(null, setId)}>
            <SubmitButton pendingText="Removing…" className="px-1 text-red-600 hover:underline">
              Remove
            </SubmitButton>
          </form>
        )}
      </div>
      <p className="mt-1 text-xs text-gray-500">
        Malaysian time, for every student the set is for. They can still answer afterwards; those
        answers are marked late in Results.
      </p>
    </div>
  );
}
