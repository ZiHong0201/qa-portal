"use client";

import { useActionState, useState } from "react";
import { renameMe } from "@/lib/actions/account";
import { FORM_THEMES } from "@/components/form-theme";
import { authText } from "@/lib/text/auth";
import type { UiLang } from "@/lib/i18n";

const { field: FIELD, button: BUTTON } = FORM_THEMES.mrtan;

/** A parent's name, as we address them; on /account above the password. */
export function NameForm({ name, lang }: { name: string; lang: UiLang }) {
  const t = authText[lang];
  // Held in state, so an error leaves what was typed in the box.
  const [value, setValue] = useState(name);
  const [state, action, pending] = useActionState(async (prev: { error?: string; success?: string }, f: FormData) => {
    const r = await renameMe(prev, f);
    // Show the name as it was saved, with the spaces tidied.
    if (r.success) setValue(String(f.get("name") ?? "").trim().replace(/\s+/g, " "));
    return r;
  }, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <div>
        <h2 className="text-base font-bold text-slate-800">{t.yourNameTitle}</h2>
        <p className="text-sm text-slate-600">{t.yourNameHelp}</p>
      </div>
      {state.error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{state.error}</p>
      )}
      {state.success && !pending && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
          {state.success}
        </p>
      )}
      <div>
        <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="name">
          {t.name}
        </label>
        <input
          id="name"
          name="name"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="name"
          maxLength={100}
          required
          className={FIELD}
        />
      </div>
      <button disabled={pending || value.trim() === ""} className={BUTTON}>
        {pending ? t.saving : t.saveName}
      </button>
    </form>
  );
}
