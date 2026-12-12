"use client";

import { useState, useTransition } from "react";
import { claimClassQuest } from "@/lib/actions/class-quests";
import type { StudentQuest } from "@/lib/class-quests";
import { useUiLang } from "@/components/ui-language";
import { homeText } from "@/lib/text/home";

function QuestRow({ quest }: { quest: StudentQuest }) {
  const t = homeText[useUiLang()];
  const [claimed, setClaimed] = useState(quest.claimed);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const pct = Math.min(100, (quest.classCount / quest.target) * 100);
  const others = Math.max(0, quest.contributors - (quest.myCount > 0 ? 1 : 0));

  function claim() {
    setError(null);
    startTransition(async () => {
      const result = await claimClassQuest(quest.id);
      if (result.error) setError(result.error);
      else setClaimed(true);
    });
  }

  return (
    <div className="rounded-xl bg-white/10 p-4 ring-1 ring-white/20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-bold">{quest.title}</p>
          <p className="text-xs text-emerald-100">
            {quest.subject ? t.questSubjectOnly(quest.subject) : t.questAnySubject}
            {quest.bonusPoints > 0 && <> · {t.questBonus(quest.bonusPoints)}</>}
          </p>
        </div>
        <div className="shrink-0">
          {quest.complete && quest.bonusPoints > 0 ? (
            claimed ? (
              <span className="rounded-lg bg-white/15 px-3 py-1.5 text-sm font-semibold">✓ {t.questClaimed}</span>
            ) : quest.myCount > 0 ? (
              <button
                type="button"
                onClick={claim}
                disabled={pending}
                className="animate-pet-pop rounded-lg bg-white px-4 py-2 font-bold text-emerald-700 shadow-sm hover:bg-emerald-50 active:scale-95 disabled:opacity-60"
              >
                {pending ? t.questClaiming : t.questClaim(quest.bonusPoints)}
              </button>
            ) : (
              <span className="text-xs text-emerald-100">{t.questJoinToClaim}</span>
            )
          ) : (
            <span className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold">
              {quest.complete ? t.questDone : t.questDaysLeft(quest.daysLeft)}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-white/20">
        <div
          className={`h-full rounded-full ${quest.complete ? "bg-amber-300" : "bg-white"} transition-all`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-emerald-50">
        <span className="font-semibold">{t.questProgress(quest.classCount, quest.target)}</span>
        <span>
          {t.questMine(quest.myCount)} · {t.questClassmates(others)}
        </span>
      </div>
      {error && <p className="mt-2 text-sm font-medium text-amber-200">{error}</p>}
    </div>
  );
}

export function ClassQuestCard({ quests }: { quests: StudentQuest[] }) {
  const t = homeText[useUiLang()];
  if (quests.length === 0) return null;
  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-md">
      <div className="pointer-events-none absolute -bottom-12 -left-10 h-40 w-40 rounded-full bg-white/10" />
      <p className="relative text-xs font-semibold tracking-wide text-emerald-200 uppercase">🤝 {t.classQuest}</p>
      <div className="relative mt-3 flex flex-col gap-3">
        {quests.map((q) => (
          <QuestRow key={q.id} quest={q} />
        ))}
      </div>
      <p className="relative mt-3 text-xs text-emerald-100/80">{t.questRules}</p>
    </section>
  );
}
