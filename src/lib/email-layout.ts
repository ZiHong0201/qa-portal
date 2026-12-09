import type { Brand } from "@/lib/brand";

/**
 * The look shared by the portal's account emails - setting up an account,
 * resetting a password: a header in the centre's colours with its icon, a
 * white card, one big button, and the link written out under it for mail
 * apps that drop buttons. Built from tables and inline styles, the only
 * layout every mail app (Gmail, Outlook, phones) draws the same; gradients
 * sit over a solid colour for the ones that ignore them.
 *
 * Every email also goes out as plain text, made from the same content.
 */

type EmailTheme = {
  page: string;
  header: string;
  headerImage: string;
  headerText: string;
  headerSub: string;
  rule: string;
  button: string;
  buttonImage: string;
  heading: string;
  link: string;
  detailsBg: string;
};

const THEMES: Record<Brand["key"], EmailTheme> = {
  mrtan: {
    page: "#eef4fb",
    header: "#0284c7",
    headerImage: "linear-gradient(135deg,#0284c7,#4f46e5)",
    headerText: "#ffffff",
    headerSub: "#dbeafe",
    rule: "#7dd3fc",
    button: "#4f46e5",
    buttonImage: "linear-gradient(90deg,#0284c7,#4f46e5)",
    heading: "#0c4a6e",
    link: "#0369a1",
    detailsBg: "#f0f9ff",
  },
  // The navy and silver of the centre's logo, as on its login page.
  yhideal: {
    page: "#f2f4f7",
    header: "#1b2b4b",
    headerImage: "linear-gradient(135deg,#1b2b4b,#2a3e66)",
    headerText: "#ffffff",
    headerSub: "#c3cad5",
    rule: "#c3cad5",
    button: "#1b2b4b",
    buttonImage: "linear-gradient(90deg,#1b2b4b,#2a3e66)",
    heading: "#1b2b4b",
    link: "#1b2b4b",
    detailsBg: "#f2f4f7",
  },
};

export type EmailContent = {
  /** The grey line mail apps show beside the subject. */
  preheader: string;
  heading: string;
  /** "Hi Ali," */
  greeting: string;
  /** Paragraphs before the button. */
  intro: string[];
  button: { label: string; url: string };
  /** Label / value rows in a box under the button: the account's email, role... */
  details?: [string, string][];
  /** Smaller print after: how long the link lasts, what to do if unexpected. */
  after: string[];
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * An account email in this brand. `assetOrigin` is where the icon is loaded
 * from - the live site, since a mail app fetches it long after sending.
 */
export function brandedEmail(
  brand: Pick<Brand, "key" | "name" | "siteName" | "sub" | "icons" | "logo" | "initials">,
  assetOrigin: string,
  c: EmailContent
): { html: string; text: string } {
  const t = THEMES[brand.key];
  const icon = `${assetOrigin}${brand.icons.tab}`;
  const font = "font-family:Arial,Helvetica,sans-serif";
  const para = (s: string) => `<p style="margin:0 0 14px;${font};font-size:15px;line-height:1.6;color:#334155">${esc(s)}</p>`;
  const small = (s: string) => `<p style="margin:0 0 8px;${font};font-size:13px;line-height:1.5;color:#64748b">${esc(s)}</p>`;

  const details = c.details?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:${t.detailsBg};border-radius:10px">
${c.details
  .map(
    ([k, v]) =>
      `<tr><td style="padding:8px 14px;${font};font-size:13px;color:#64748b;width:90px;vertical-align:top">${esc(k)}</td><td style="padding:8px 14px;${font};font-size:14px;color:#0f172a;font-weight:bold;word-break:break-all">${esc(v)}</td></tr>`
  )
  .join("\n")}
</table>`
    : "";

  // A brand with a logo shows it; one without draws its initials as text,
  // which - unlike a picture - every mail app shows straight away.
  const badge = brand.logo
    ? `<td style="vertical-align:middle"><img src="${esc(icon)}" width="48" height="48" alt="${esc(brand.initials)}" style="display:block;border:2px solid ${t.rule};border-radius:12px"></td>`
    : `<td width="44" height="44" align="center" style="vertical-align:middle;width:44px;height:44px;border:2px solid ${t.rule};border-radius:12px;${font};font-size:17px;font-weight:bold;color:${t.headerSub};letter-spacing:.5px">${esc(brand.initials)}</td>`;

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(c.heading)}</title></head>
<body style="margin:0;padding:0;background:${t.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${t.page}">
<tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">

<tr><td style="background:${t.header};background-image:${t.headerImage};border-radius:16px 16px 0 0;padding:22px 28px">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
    ${badge}
    <td style="vertical-align:middle;padding-left:14px">
      <div style="${font};font-size:20px;font-weight:bold;color:${t.headerText};letter-spacing:.3px">${esc(brand.name)}</div>
      <div style="${font};font-size:13px;color:${t.headerSub}">${esc(brand.sub.en)}</div>
    </td>
  </tr></table>
</td></tr>
<tr><td style="height:4px;background:${t.rule};font-size:0;line-height:0">&nbsp;</td></tr>

<tr><td style="background:#ffffff;border-radius:0 0 16px 16px;padding:30px 28px 26px">
  <h1 style="margin:0 0 18px;${font};font-size:22px;line-height:1.3;color:${t.heading}">${esc(c.heading)}</h1>
  ${para(c.greeting)}
  ${c.intro.map(para).join("\n  ")}
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 22px"><tr>
    <td style="background:${t.button};background-image:${t.buttonImage};border-radius:999px">
      <a href="${esc(c.button.url)}" style="display:inline-block;padding:13px 30px;${font};font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px">${esc(c.button.label)}</a>
    </td>
  </tr></table>
  ${details}
  ${small("Button not working? Copy this link into your browser:")}
  <p style="margin:0 0 18px;${font};font-size:12px;line-height:1.5;word-break:break-all"><a href="${esc(c.button.url)}" style="color:${t.link}">${esc(c.button.url)}</a></p>
  <div style="border-top:1px solid #e2e8f0;padding-top:14px">
  ${c.after.map(small).join("\n  ")}
  </div>
</td></tr>

<tr><td align="center" style="padding:18px 12px;${font};font-size:12px;line-height:1.5;color:#94a3b8">
  ${esc(brand.siteName)} · exercise-portal.app
</td></tr>

</table>
</td></tr></table>
</body></html>`;

  const text = [
    c.greeting,
    "",
    ...c.intro.flatMap((p) => [p, ""]),
    `${c.button.label}: ${c.button.url}`,
    "",
    ...(c.details?.length ? [...c.details.map(([k, v]) => `${k}: ${v}`), ""] : []),
    ...c.after.flatMap((p) => [p, ""]),
    brand.siteName,
  ].join("\n");

  return { html, text };
}
