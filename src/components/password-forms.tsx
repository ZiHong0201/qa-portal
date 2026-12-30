"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { changeMyPassword, forgotPassword, resetForgottenPassword, setWelcomePassword } from "@/lib/actions/password";
import { type RequestState, requestStudentAccount } from "@/lib/actions/account-requests";
import type { UiLang } from "@/lib/i18n";
import { authText } from "@/lib/text/auth";
import { BRANDS, type BrandKey } from "@/lib/brand";
import { FORM_THEMES } from "@/components/form-theme";
import { LockedEmail } from "@/components/locked-email";

// Each form takes its language from the page rather than useUiLang(): the
// pages pin English on the payment site whatever the cookie says.

// Mr Tan's colours, for the forms that only his pages show.
const FIELD = FORM_THEMES.mrtan.field;
const BUTTON = FORM_THEMES.mrtan.button;

function Notice({ state }: { state: { error?: string; success?: string } }) {
  if (state.error) {
    return (
      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
        {state.success}
      </p>
    );
  }
  return null;
}

function Field({
  label,
  name,
  value,
  onChange,
  autoComplete,
  type = "password",
  className = FIELD,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  type?: string;
  className?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required
        className={className}
      />
    </div>
  );
}

export function ChangePasswordForm({
  lang,
  firstLogin = false,
}: {
  lang: UiLang;
  /** Replacing a password someone else chose: on success, on to their home
   * page, which the server renders afresh and so sees the account cleared. */
  firstLogin?: boolean;
}) {
  const t = authText[lang];
  const router = useRouter();
  // Held in state: React resets an uncontrolled form once its action returns,
  // which would wipe what was typed when the answer is an error.
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, action, pending] = useActionState(async (prev: { error?: string; success?: string }, f: FormData) => {
    const r = await changeMyPassword(prev, f);
    if (r.success) {
      if (firstLogin) router.replace("/");
      setCurrent("");
      setPassword("");
      setConfirm("");
    }
    return r;
  }, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <Notice state={state} />
      <Field
        label={firstLogin ? t.givenPassword : t.currentPassword}
        name="current"
        value={current}
        onChange={setCurrent}
        autoComplete="current-password"
      />
      <Field label={t.newPassword} name="password" value={password} onChange={setPassword} autoComplete="new-password" />
      <Field label={t.newPasswordAgain} name="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      <p className="-mt-2 text-xs text-slate-500">{t.minLength}</p>
      <button disabled={pending} className={BUTTON}>
        {pending ? t.saving : t.changePassword}
      </button>
    </form>
  );
}

export function ForgotPasswordForm({ lang }: { lang: UiLang }) {
  const t = authText[lang];
  const [state, action, pending] = useActionState(forgotPassword, {});
  const [email, setEmail] = useState("");
  if (state.success) {
    return (
      <div className="flex flex-col gap-4">
        <Notice state={state} />
        <Link href="/login" className="text-center text-sm font-medium text-sky-700 hover:underline">
          {t.backToLogin}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <Notice state={state} />
      <p className="text-sm text-slate-600">{t.forgotHelp}</p>
      <Field label={t.email} name="email" type="email" value={email} onChange={setEmail} autoComplete="email" />
      <button disabled={pending} className={BUTTON}>
        {pending ? t.sending : t.emailResetLink}
      </button>
      <Link href="/login" className="text-center text-sm font-medium text-sky-700 hover:underline">
        {t.backToLogin}
      </Link>
    </form>
  );
}

/**
 * What a student sees once their request has gone. Most are approved within
 * moments, so it sends them to their email rather than leaving them waiting:
 * where the link goes, what the email is called, and what to tap in it.
 */
function RequestSentPanel({
  sent,
  site,
  lang,
  loginHref,
  theme,
  onAgain,
}: {
  sent: NonNullable<RequestState["sent"]>;
  /** The site's name, as the email's subject gives it. */
  site: string;
  lang: UiLang;
  loginHref: string;
  theme: BrandKey;
  onAgain: () => void;
}) {
  const t = authText[lang];
  const th = FORM_THEMES[theme];
  // The form's button is far down a phone's screen: bring the top of this into
  // view, or they would land on its last lines.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => top.current?.scrollIntoView({ block: "start" }), []);
  const dark = theme === "yhideal" ? "bg-[#1B2B4B]" : "bg-gradient-to-br from-sky-600 to-indigo-600";
  return (
    <div ref={top} className="flex scroll-mt-8 flex-col gap-4" role="status">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className={`flex h-14 w-14 items-center justify-center rounded-full text-white ${dark}`}>
          <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m3.5 7 8.5 6 8.5-6" />
          </svg>
        </span>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">{t.sentTitle[sent.ready]}</h2>
          <p className="mt-1 text-sm text-slate-600">{t.sentWhen[sent.ready]}</p>
        </div>
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-center">
        <p className="text-sm text-emerald-800">{t.sentTo[sent.ready]}</p>
        <p className="font-bold break-all text-emerald-950">{sent.email}</p>
        <button type="button" onClick={onAgain} className="mt-1 py-1 text-sm font-medium text-emerald-800 underline">
          {t.wrongEmail}
        </button>
      </div>

      <ol className="flex flex-col gap-3">
        {t.sentSteps(site).map((step, i) => (
          <li key={i} className="flex items-start gap-3 text-slate-800">
            <span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${dark}`}>
              {i + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <p className="border-t border-slate-200 pt-3 text-sm text-slate-600">
        {t.sentHelp[sent.ready]}
        <Link href="/forgot-password" className={`${th.link} underline`}>
          {t.forgotPassword}
        </Link>
        {t.sentHelpEnd[sent.ready]}
      </p>
      <Link href={loginHref} className={`text-center text-sm ${th.link}`}>
        {t.backToLogin}
      </Link>
    </div>
  );
}

export function RequestAccountForm({
  lang,
  centres,
  centre,
  grades,
  loginHref = "/login",
  theme = "mrtan",
}: {
  lang: UiLang;
  /** The tuition centres to choose from; none hides the question. */
  centres: { id: string; name: string }[];
  /** The grades to choose from (master data); none hides the question. */
  grades: string[];
  /**
   * Set on a centre's own page (/yhidealacademy): sent as is, neither asked
   * nor shown - the page itself already says which centre it is.
   */
  centre?: { id: string; name: string };
  /** Where "back to login" goes: the centre's own page when there is one. */
  loginHref?: string;
  /** Whose colours: YH Ideal's page draws the form in its slate-blue. */
  theme?: BrandKey;
}) {
  const t = authText[lang];
  const th = FORM_THEMES[theme];
  const [state, action, pending] = useActionState<RequestState, FormData>(requestStudentAccount, {});
  // The answer they went back from, to correct what they typed: the form
  // shows again, as they left it, until the next answer comes.
  const [leftBehind, setLeftBehind] = useState<RequestState | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [centreId, setCentreId] = useState("");
  const [grade, setGrade] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  if (state.sent && state !== leftBehind) {
    // As brandForCentreId() picks it for the email.
    const chosen = centre ?? centres.find((c) => c.id === centreId);
    const brand = Object.values(BRANDS).find((b) => b.centreName !== null && b.centreName === chosen?.name) ?? BRANDS.mrtan;
    return (
      <RequestSentPanel
        sent={state.sent}
        site={brand.siteName}
        lang={lang}
        loginHref={loginHref}
        theme={theme}
        onAgain={() => setLeftBehind(state)}
      />
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <Notice state={state} />
      <p className="text-sm text-slate-600">{t.requestHelp}</p>
      <Field label={t.yourName} name="name" type="text" value={name} onChange={setName} autoComplete="name" className={th.field} />
      <Field label={t.studentEmail} name="email" type="email" value={email} onChange={setEmail} autoComplete="email" className={th.field} />
      {centre ? (
        <input type="hidden" name="centreId" value={centre.id} />
      ) : centres.length > 0 && (
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="centreId">
            {t.yourCentre}
          </label>
          <select
            id="centreId"
            name="centreId"
            value={centreId}
            onChange={(e) => setCentreId(e.target.value)}
            required
            className={th.field}
          >
            <option value="" disabled>
              {t.chooseCentre}
            </option>
            {centres.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {grades.length > 0 && (
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="grade">
            {t.yourGrade}
          </label>
          <select
            id="grade"
            name="grade"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            required
            className={th.field}
          >
            <option value="" disabled>
              {t.chooseGrade}
            </option>
            {grades.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      )}
      <fieldset className="flex flex-col gap-4 border-t border-slate-200 pt-4">
        <legend className="pr-2 text-sm font-bold text-slate-800">{t.parentSection}</legend>
        <p className="-mt-2 text-xs text-slate-500">{t.parentHelp}</p>
        <Field
          label={t.parentEmail}
          name="parentEmail"
          type="email"
          value={parentEmail}
          onChange={setParentEmail}
          autoComplete="off"
          className={th.field}
        />
      </fieldset>
      <button disabled={pending} className={th.button}>
        {pending ? t.sending : t.requestAccount}
      </button>
      <Link href={loginHref} className={`text-center text-sm ${th.link}`}>
        {t.backToLogin}
      </Link>
    </form>
  );
}

/**
 * /welcome: a newly approved student choosing their first password, in their
 * centre's look. Done, it points them at their centre's login page.
 */
export function WelcomeForm({
  token,
  email,
  lang,
  loginHref,
  theme = "mrtan",
  askName,
}: {
  token: string;
  email: string;
  lang: UiLang;
  loginHref: string;
  theme?: BrandKey;
  /** A parent's link: ask how to address them, starting from the name we
   * have ("" when nobody gave one). Left out for a student. */
  askName?: string;
}) {
  const t = authText[lang];
  const th = FORM_THEMES[theme];
  const [state, action, pending] = useActionState(setWelcomePassword.bind(null, token), {});
  const [name, setName] = useState(askName ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  if (state.success) {
    return (
      <div className="flex flex-col gap-4">
        <Notice state={state} />
        <Link href={loginHref} className={`${th.button} text-center`}>
          {t.logIn}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <Notice state={state} />
      {askName !== undefined && (
        <div>
          <Field label={t.yourNameTitle} name="name" type="text" value={name} onChange={setName} autoComplete="name" className={th.field} />
          <p className="mt-1 text-xs text-slate-500">{t.addressHint}</p>
        </div>
      )}
      <LockedEmail label={t.email} email={email} theme={theme} />
      <Field label={t.password} name="password" value={password} onChange={setPassword} autoComplete="new-password" className={th.field} />
      <Field label={t.passwordAgain} name="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" className={th.field} />
      <p className="-mt-2 text-xs text-slate-500">{t.minLength}</p>
      <button disabled={pending} className={th.button}>
        {pending ? t.saving : t.setMyPassword}
      </button>
    </form>
  );
}

export function ResetPasswordForm({
  token,
  lang,
  loginHref = "/login",
}: {
  token: string;
  lang: UiLang;
  /** The account's own centre's login page, for a browser that has not been there before. */
  loginHref?: string;
}) {
  const t = authText[lang];
  const [state, action, pending] = useActionState(resetForgottenPassword.bind(null, token), {});
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  if (state.success) {
    return (
      <div className="flex flex-col gap-4">
        <Notice state={state} />
        <Link href={loginHref} className={`${BUTTON} text-center`}>
          {t.logIn}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <Notice state={state} />
      <Field label={t.newPassword} name="password" value={password} onChange={setPassword} autoComplete="new-password" />
      <Field label={t.newPasswordAgain} name="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      <p className="-mt-2 text-xs text-slate-500">{t.minLength}</p>
      <button disabled={pending} className={BUTTON}>
        {pending ? t.saving : t.setNewPassword}
      </button>
    </form>
  );
}
