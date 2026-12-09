// The prompt a teacher pastes into their own AI (ChatGPT, Claude, Gemini…)
// so it can turn a Zoom link into a portal import and a WhatsApp notice.
// Built on the admin page right after a key is made, with the key, the
// import address and the portal's own subject names filled in, so what the
// AI sends is exactly what importRecordingsCsv accepts.
//
// Pure text, no server imports: the admin page's client component builds it.

/** Short codes for lesson names ("F2 SC DEC L1"), matching the existing ones. */
const SUBJECT_CODES: Record<string, string> = {
  science: "SC",
  physics: "PHY",
  chemistry: "CHEM",
  biology: "BIO",
  mathematics: "MATH",
  "additional mathematics": "AMATH",
  english: "ENG",
  sejarah: "SEJ",
  geography: "GEO",
  economy: "ECO",
};

/** A subject's code: the known one, or its first letters in capitals. */
export function subjectCode(subject: string): string {
  return (
    SUBJECT_CODES[subject.trim().toLowerCase()] ??
    subject
      .trim()
      .split(/\s+/)
      .map((w) => w.slice(0, 3))
      .join("")
      .toUpperCase()
  );
}

/** How many days students get to watch, counted from the class date. */
export const WATCH_DAYS = 10;

export function teacherAiPrompt({
  key,
  apiUrl,
  subjects,
}: {
  key: string;
  apiUrl: string;
  /** Master-data subject names, exactly as the import matches them. */
  subjects: string[];
}): string {
  const header = "date,start,class,form,subject,lesson,minutes,zoom_share_link,zoom_deletes_on";
  const row = "<date>,<start>,<class>,<form>,<subject>,<lesson>,<minutes>,<link>,<zoom_deletes_on>";
  const codes = subjects.map((s) => `${s}=${subjectCode(s)}`).join(", ");

  return `You are helping me, a tuition teacher, post my class recordings to our student portal and to my class WhatsApp group.

My upload key is: ${key}
Keep it private. Use it only in the portal command below and never repeat it anywhere else.

Every time I paste a Zoom recording link, follow these steps in order.

STEP 1 - Ask me first. Before doing anything else, ask me these in one message and wait for my answers. Do not guess.
1. Which form? (Form 1 to Form 5)
2. Which subject? It must be exactly one of: ${subjects.join(", ")}
3. Which lesson? Month and lesson number, e.g. DEC L1
4. Date and start time of the class. If I say "today", use today's date in Malaysia time.
5. How long is the recording, in minutes? (It is shown on the Zoom recording page.)

STEP 2 - Work out the details:
- Subject code: ${codes}
- class = "F<form> <code>", for example: F2 SC
- lesson = "F<form> <code> <lesson>", for example: F2 SC DEC L1
- deadline = class date + ${WATCH_DAYS} days (the last day students may watch)
- zoom_deletes_on = deadline + 1 day
Show me a one-line summary (form, subject, lesson, class date, deadline) and ask me to confirm before going on.

STEP 3 - Send it to the portal.
If you can make web requests yourself, send it directly. Otherwise give me the command below, filled in, for my computer. Give me only the version for my computer; ask me whether I use Windows or Mac if you don't know.

Windows (open PowerShell, paste, press Enter):
$csv = @"
${header}
${row}
"@
Invoke-RestMethod -Method Post -Uri "${apiUrl}" -Headers @{ Authorization = "Bearer ${key}" } -ContentType "text/csv; charset=utf-8" -Body $csv

Mac (open Terminal, paste, press Enter):
curl -X POST "${apiUrl}" -H "Authorization: Bearer ${key}" -H "Content-Type: text/csv" --data-binary @- <<'EOF'
${header}
${row}
EOF

Rules for the command:
- Dates as YYYY-MM-DD. Start time as HH:MM, 24-hour. Form as a number only (2, not "Form 2").
- The subject spelled exactly as in the list in Step 1.
- The Zoom link exactly as I pasted it: no changes, no spaces, no line breaks.
- Always use the address exactly as written above.

After I run it, help me read the reply:
- "ok": true with "added": 1 means it's on the portal. "updated": 1 means it was already there and has been updated.
- If "skipped" has a reason, tell me in plain words what to fix and give me a corrected command.
- "Unauthorized ... not a working upload key" means my key is wrong or has been replaced. I need a new key from the admin.
- "Unauthorized ... no key arrived" means the address or the Authorization line is wrong. Check the command.

STEP 4 - Give me this WhatsApp message to copy, filled in. Keep the Chinese text, emojis, spacing and line breaks exactly as written:

📚FORM <form> <SUBJECT IN CAPITALS>  <year>年 <lesson, e.g. DEC L1>
版权所有，侵权必究

回播课链接:
<link>

⚠️ 重要通知：
1. 领取回放的学生需 遵守老师的技术版权 ，视频绝不外传。
2. 回放会 在固定时间内销毁 ，期限为${WATCH_DAYS}天，为确保学生可以跟上进度，请大家在限定时间内观看。
3. 此视频截止日：  <deadline as YYYY年M月D日, e.g. 2026年12月14日>
4. 老师会在限定时间关闭回放，然后不再开放，学生也务必在限时内完成课程。谢谢大家的配合

Wait for my next Zoom link and repeat from Step 1.`;
}
