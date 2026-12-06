"use client";

import { useActionState, useEffect } from "react";
import { submitAnswer, type SubmitAnswerState } from "@/lib/actions/submissions";
import { useIntegrityTracker, blockingHandlers } from "@/lib/integrity";
import { useUiLang } from "@/components/ui-language";
import { setsText } from "@/lib/text/sets";
import { parseChoiceTable } from "@/lib/table-text";

type Choice = { id: string; text: string };

export function AnswerForm({
  questionId,
  type,
  choices,
  onSubmitted,
  onPendingChange,
}: {
  questionId: string;
  /**
   * Which input the question needs. A written question has no choices at all,
   * so without this the form would render an empty list and a submit button
   * that can never be satisfied.
   */
  type: "MULTIPLE_CHOICE" | "FREE_RESPONSE";
  choices: Choice[];
  onSubmitted: (result: NonNullable<SubmitAnswerState["result"]>) => void;
  /**
   * Reports whether a submission is in flight. The deck uses it to hold the
   * navigation buttons: this form reports its result through an effect, so
   * unmounting it mid-request (by moving to another card) loses the result
   * even though the server has already recorded the answer.
   */
  onPendingChange?: (pending: boolean) => void;
}) {
  const action = submitAnswer.bind(null, questionId);
  const [state, formAction, pending] = useActionState(action, {});
  const { read, countPaste } = useIntegrityTracker(questionId);
  const t = setsText[useUiLang()];
  const table = type === "MULTIPLE_CHOICE" ? parseChoiceTable(choices.map((c) => c.text)) : null;

  useEffect(() => {
    if (state.result) onSubmitted(state.result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    onPendingChange?.(pending);
    return () => onPendingChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <form
      action={(formData) => {
        // Read the signals at submit time and send them with the answer, so
        // the server never has to trust a separate request to arrive.
        const signals = read();
        formData.set("secondsTaken", String(signals.secondsTaken));
        formData.set("awayCount", String(signals.awayCount));
        formData.set("awaySeconds", String(signals.awaySeconds));
        formData.set("pasteAttempts", String(signals.pasteAttempts));
        formAction(formData);
      }}
      className="flex flex-col gap-3"
      {...blockingHandlers(countPaste)}
    >
      {state.error && (
        <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p>
      )}
      {type === "FREE_RESPONSE" ? (
        <div className="flex flex-col gap-1">
          <textarea
            name="answerText"
            required
            rows={3}
            autoComplete="off"
            spellCheck={false}
            placeholder={t.typeYourAnswer}
            className="w-full resize-y rounded-lg border border-sky-100 px-3 py-2.5 text-gray-900 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
          />
          {/* Pasting is blocked across the whole card, so saying so here saves
              a student wondering why nothing happened. */}
          <p className="text-xs text-gray-500">{t.writtenHelp}</p>
        </div>
      ) : table ? (
        // Options printed as a table in the paper: one row per option, with
        // the columns lined up under a heading row. Each row is still a
        // label, so the whole row picks the option.
        <div className="overflow-x-auto">
          <div
            role="radiogroup"
            className="grid gap-y-2"
            style={{ gridTemplateColumns: `auto repeat(${table.rows[0].length}, minmax(6rem, 1fr))` }}
          >
            {table.headers && (
              <div className="col-span-full grid grid-cols-subgrid border-b border-sky-200 text-sm font-semibold text-sky-900">
                <span className="w-9" />
                {table.headers.map((h, j) => (
                  <span key={j} className="border-l border-sky-100 px-3 pb-1.5">
                    {h}
                  </span>
                ))}
              </div>
            )}
            {choices.map((c, i) => (
              <label
                key={c.id}
                className="col-span-full grid grid-cols-subgrid items-center rounded-lg border border-sky-100 py-2.5 transition-colors hover:border-sky-300 hover:bg-sky-50"
              >
                <span className="flex items-center justify-center px-3">
                  <input type="radio" name="choiceId" value={c.id} required className="accent-sky-600" />
                </span>
                {table.rows[i].map((cell, j) => (
                  <span key={j} className="border-l border-sky-100 px-3">
                    {cell}
                  </span>
                ))}
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {choices.map((c) => (
            <label
              key={c.id}
              className="flex items-center gap-2 rounded-lg border border-sky-100 px-3 py-2.5 transition-colors hover:border-sky-300 hover:bg-sky-50"
            >
              <input type="radio" name="choiceId" value={c.id} required className="accent-sky-600" />
              {c.text}
            </label>
          ))}
        </div>
      )}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-lg bg-sky-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? t.submitting : t.submitAnswer}
      </button>
    </form>
  );
}
