"use server";

import { revalidatePath } from "next/cache";
import type { Session } from "next-auth";
import { auth } from "@/auth";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { rewardsText } from "@/lib/text/rewards";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity.server";
import { canEditSubject, editableSubjects, isAdmin, isStaff } from "@/lib/permissions";
import {
  addFreeStudent,
  checkDriveFile,
  createUploadKey,
  exchangeRecording,
  importRecordingsCsv,
  recordingCentresFor,
  removeFreeStudent,
  revokeUploadKey,
  saveRecordingPrices,
  saveWatchDays,
  setDriveVideo,
  setRecordingEnabled,
  setRecordingsEnabled,
  setWatchUntil,
} from "@/lib/recordings.server";
import { MAX_RECORDING_PRICE, MAX_WATCH_DAYS, classNameFor, driveFileIdFrom } from "@/lib/recordings";

export type RecordingExchangeState = { error?: string; success?: string; link?: string };

/** A student spending points to watch one class recording. */
export async function exchangeForRecording(
  _prev: RecordingExchangeState,
  formData: FormData
): Promise<RecordingExchangeState> {
  const lang = await getUiLang();
  const t = rewardsText[lang].gift;
  const session = await auth();
  if (!session || session.user.role !== "STUDENT") return { error: t.mustBeStudent };
  if (await isSuspended(session.user.id)) return { error: suspendedError(lang) };

  const result = await exchangeRecording(session.user.id, String(formData.get("recordingId") ?? ""));
  if (!result.ok) {
    const why = {
      unavailable: t.recordingUnavailable,
      closed: t.recordingClosed,
      deleted: t.recordingDeleted,
      already: t.recordingAlready,
      cannotAfford: t.recordingCannotAfford,
    }[result.reason];
    return { error: why };
  }

  // The page reloads with the link in place, and the nav with the new balance.
  revalidatePath("/dashboard", "layout");
  return { success: t.recordingExchanged(result.lesson, result.cost) };
}

/**
 * The centre an admin action is for, if this person runs its recordings.
 * Every action below acts on one centre, so a centre's admin can never
 * change another centre's recordings, prices or keys.
 */
async function managedCentre(centreId: unknown): Promise<{ id: string; name: string } | null> {
  if (typeof centreId !== "string") return null;
  const centres = await recordingCentresFor(await auth());
  return centres.find((c) => c.id === centreId) ?? null;
}

const NOT_YOURS = "You do not run recordings for that centre.";
const ADMINS_ONLY = "Only an admin can change that.";

/** managedCentre, for what only an admin may change: prices, the switch. */
async function adminCentre(centreId: unknown): Promise<{ id: string; name: string } | null> {
  return isAdmin(await auth()) ? managedCentre(centreId) : null;
}

function refresh() {
  revalidatePath("/admin/recordings");
  revalidatePath("/dashboard", "layout");
}

/** Biggest CSV the upload form takes - years of classes, far past any real file. */
const MAX_CSV_BYTES = 1_000_000;

/**
 * The admin page's upload: recordings.csv as a file, or its rows pasted in,
 * for the centre the page is showing. The same import the API runs.
 */
export async function uploadRecordingsCsv(
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const centre = await managedCentre(formData.get("centreId"));
  if (!centre) return { error: NOT_YOURS };

  const file = formData.get("file");
  const pasted = formData.get("csv");
  let csv = "";
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_CSV_BYTES) return { error: "That file is too big to be recordings.csv." };
    csv = await file.text();
  } else if (typeof pasted === "string") {
    csv = pasted;
  }
  if (!csv.trim()) return { error: "Choose recordings.csv, or paste its rows - header line included." };
  if (csv.length > MAX_CSV_BYTES) return { error: "That is too much text to be recordings.csv." };

  const session = await auth();
  const result = await importRecordingsCsv(csv, "upload", {
    centreId: centre.id,
    uploaderId: null,
    by: session?.user.name ?? "an admin",
  });
  refresh();
  if (!result.ok) return { error: result.error ?? "The import failed." };
  if (session) {
    await logActivity(
      session,
      "recording.import",
      `Imported recordings.csv for ${centre.name}: ${result.added} new, ${result.updated} updated${
        result.skipped.length ? `, ${result.skipped.length} skipped` : ""
      }`,
      centre.id
    );
  }
  return {
    success: `Imported for ${centre.name}: ${result.added} new, ${result.updated} updated${
      result.skipped.length ? `, ${result.skipped.length} skipped` : ""
    }.`,
  };
}

/** The admin page's price form: what a centre's recordings cost, and how long an exchange lasts. */
export async function updateRecordingPrices(
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const centre = await adminCentre(formData.get("centreId"));
  if (!centre) return { error: ADMINS_ONLY };

  const read = (key: string) => {
    const raw = formData.get(key);
    const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
    return Number.isInteger(n) && n >= 0 && n <= MAX_RECORDING_PRICE ? n : null;
  };
  const latest = read("latest");
  const older = read("older");
  if (latest === null || older === null) {
    return { error: `Enter whole numbers of points from 0 to ${MAX_RECORDING_PRICE.toLocaleString("en")}.` };
  }

  const days = Number(formData.get("days"));
  if (!Number.isInteger(days) || days < 1 || days > MAX_WATCH_DAYS) {
    return { error: `Enter a whole number of days from 1 to ${MAX_WATCH_DAYS}.` };
  }

  await saveRecordingPrices(centre.id, { latest, older });
  await saveWatchDays(centre.id, days);
  const session = await auth();
  if (session) {
    await logActivity(
      session,
      "recording.update",
      `Set recording prices for ${centre.name}: latest ${latest} points, older ${older}, ${days} days to watch`,
      centre.id
    );
  }
  refresh();
  return { success: `Saved: latest ${latest} points, older ${older}, ${days} days to watch.` };
}

/** Makes recordings free for one student at the centre, by their login email. */
export async function makeFreeForStudent(
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const centre = await adminCentre(formData.get("centreId"));
  if (!centre) return { error: ADMINS_ONLY };
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const student = email ? await addFreeStudent(centre.id, email) : null;
  if (!student) return { error: `No student at ${centre.name} logs in with that email.` };
  const session = await auth();
  if (session) {
    await logActivity(session, "recording.update", `Made recordings free for ${student.name} at ${centre.name}`, student.id);
  }
  refresh();
  return { success: `Free for ${student.name} from now on.` };
}

/** Back to the usual price for that student. What they already have stays theirs. */
export async function endFreeForStudent(centreId: string, studentId: string): Promise<void> {
  const centre = await adminCentre(centreId);
  if (!centre) throw new Error(ADMINS_ONLY);
  await removeFreeStudent(centre.id, studentId);
  const session = await auth();
  if (session) await logActivity(session, "recording.update", `Ended free recordings for a student at ${centre.name}`, studentId);
  refresh();
}

/** Moves the day one student's exchange can be watched until. */
export async function changeDueDate(
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const session = await auth();
  const centres = await recordingCentresFor(session);
  if (centres.length === 0) return { error: NOT_YOURS };
  const day = formData.get("watchUntil");
  if (typeof day !== "string" || !DAY.test(day)) return { error: "Choose a date." };
  const changed = await setWatchUntil(String(formData.get("purchaseId") ?? ""), day, centres.map((c) => c.id));
  if (!changed) return { error: NOT_YOURS };
  if (session) {
    await logActivity(session, "recording.update", `Set ${changed.student}'s due date for "${changed.lesson}" to ${day}`, changed.recordingId);
  }
  revalidatePath(`/admin/recordings/${changed.recordingId}`);
  revalidatePath("/dashboard", "layout");
  return { success: "Saved." };
}

/**
 * The admin page's switch for a centre's whole feature. Off hides the
 * Recordings page and link from every student there until switched back on.
 */
export async function switchRecordings(centreId: string, on: boolean): Promise<void> {
  const centre = await adminCentre(centreId);
  if (!centre) throw new Error(ADMINS_ONLY);
  await setRecordingsEnabled(centre.id, on);
  const session = await auth();
  if (session) {
    await logActivity(session, "recording.update", `Turned recordings ${on ? "on" : "off"} for ${centre.name}`, centre.id);
  }
  refresh();
}

/** The switch on one recording: off hides it from every student. */
export async function switchRecording(recordingId: string, on: boolean): Promise<void> {
  const session = await auth();
  const centres = await recordingCentresFor(session);
  if (centres.length === 0) throw new Error(NOT_YOURS);
  const changed = await setRecordingEnabled(recordingId, on, centres.map((c) => c.id));
  if (changed && session) {
    const recording = await prisma.classRecording.findUnique({
      where: { id: recordingId },
      select: { lesson: true, grade: true, subject: true },
    });
    await logActivity(
      session,
      "recording.update",
      `Turned ${on ? "on" : "off"} recording "${recording?.lesson ?? recordingId}"${
        recording ? ` (${recording.grade} ${recording.subject})` : ""
      }`,
      recordingId
    );
  }
  refresh();
}

/**
 * Gives a recording its Google Drive video, so students watch it in the
 * portal's player. The file has to be open to anyone with the link, or Drive's
 * player shows nothing, and have downloading turned off: both are checked as a
 * visitor would find them, and a file that fails is not saved.
 */
export async function saveDriveVideo(
  recordingId: string,
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const session = await auth();
  const centres = await recordingCentresFor(session);
  if (centres.length === 0) return { error: NOT_YOURS };

  const link = formData.get("driveLink");
  const fileId = typeof link === "string" ? driveFileIdFrom(link) : null;
  if (!fileId) return { error: "Paste the video's own Drive link, starting https://drive.google.com/file/d/" };

  const { opens, downloads } = await checkDriveFile(fileId);
  if (opens === false) {
    return { error: "Drive won't open this video for students. In Drive, share it with Anyone with the link, as Viewer." };
  }
  if (downloads === true) {
    return { error: "Students could download this video. In Drive's share settings, turn off download for viewers first." };
  }

  if (!(await setDriveVideo(recordingId, fileId, centres.map((c) => c.id)))) return { error: NOT_YOURS };
  await logDriveVideo(session, recordingId, "Set the Drive video of");
  refresh();
  return {
    success:
      opens === null || downloads === null
        ? "Saved, but its sharing could not be checked. Try Preview."
        : "Saved. Students watch it in the portal.",
  };
}

/** Takes a recording's Drive video away: it opens in Zoom again. */
export async function removeDriveVideo(recordingId: string): Promise<void> {
  const session = await auth();
  const centres = await recordingCentresFor(session);
  if (!(await setDriveVideo(recordingId, null, centres.map((c) => c.id)))) throw new Error(NOT_YOURS);
  await logDriveVideo(session, recordingId, "Removed the Drive video of");
  refresh();
}

async function logDriveVideo(session: Session | null, recordingId: string, did: string) {
  if (!session) return;
  const r = await prisma.classRecording.findUnique({
    where: { id: recordingId },
    select: { lesson: true, grade: true, subject: true },
  });
  await logActivity(
    session,
    "recording.update",
    `${did} recording "${r?.lesson ?? recordingId}"${r ? ` (${r.grade} ${r.subject})` : ""}`,
    recordingId
  );
}

export type UploadKeyState = { error?: string; key?: string; teacher?: string };

/**
 * Makes a teacher a new upload key for a centre they teach at, replacing any
 * key they had. The key comes back once, for the admin to pass on: only its
 * hash is kept. A teacher may make one for themself only; an admin, for any
 * teacher at their centre.
 */
export async function makeUploadKey(_prev: UploadKeyState, formData: FormData): Promise<UploadKeyState> {
  const centre = await managedCentre(formData.get("centreId"));
  if (!centre) return { error: NOT_YOURS };
  const teacherId = formData.get("teacherId");
  if (typeof teacherId !== "string" || !teacherId) return { error: "Choose a teacher." };
  const session = await auth();
  const me = session?.user.id;
  if (!isAdmin(session) && teacherId !== me) return { error: "You can only make your own key." };

  const teacher = await prisma.user.findFirst({
    where: {
      id: teacherId,
      role: { in: ["TEACHER", "ADMIN"] },
      teachingCentres: { some: { centreId: centre.id } },
    },
    select: { id: true, name: true },
  });
  if (!teacher) return { error: `That teacher does not work at ${centre.name}.` };

  const key = await createUploadKey(teacher.id, centre.id);
  if (session) {
    await logActivity(session, "recording.create", `Made a recordings upload key for ${teacher.name} at ${centre.name}`, teacher.id);
  }
  revalidatePath("/admin/recordings");
  return { key, teacher: teacher.name };
}

/**
 * Stops a key working at once - a partnership ended, or a key was shared. An
 * admin may revoke any key at their centre; a teacher, only their own.
 */
export async function revokeKey(keyId: string): Promise<void> {
  const session = await auth();
  const centres = await recordingCentresFor(session);
  const key = await prisma.recordingUploadKey.findUnique({
    where: { id: keyId },
    select: { centreId: true, teacherId: true },
  });
  if (!key || !centres.some((c) => c.id === key.centreId)) throw new Error(NOT_YOURS);
  const me = session?.user.id;
  if (!isAdmin(session) && key.teacherId !== me) throw new Error("You can only revoke your own key.");
  const revoked = await revokeUploadKey(keyId);
  if (revoked && session) {
    const teacher = await prisma.user.findUnique({ where: { id: key.teacherId }, select: { name: true } });
    const centre = centres.find((c) => c.id === key.centreId);
    await logActivity(
      session,
      "recording.delete",
      `Revoked the recordings upload key of ${teacher?.name ?? "a teacher"}${centre ? ` at ${centre.name}` : ""}`,
      keyId
    );
  }
  revalidatePath("/admin/recordings");
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * One recording from its Zoom link, typed in on /admin/recordings - for a
 * teacher with a link and no recordings.csv. It goes live at once, filed
 * under the teacher who added it, exactly as if the CSV had brought it.
 * The same link again updates that recording rather than adding a second.
 */
export async function addRecordingLink(
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const centre = await managedCentre(formData.get("centreId"));
  if (!centre) return { error: NOT_YOURS };
  const session = await auth();

  const text = (key: string) => {
    const v = formData.get(key);
    return typeof v === "string" ? v.trim() : "";
  };
  const shareLink = text("shareLink");
  const grade = text("grade");
  const subjectTyped = text("subject");
  const lesson = text("lesson");
  const day = text("day");
  const startTime = text("startTime");
  const minutes = Number(text("minutes"));
  const deletesOn = text("deletesOn");

  let url: URL | null = null;
  try {
    url = new URL(shareLink);
  } catch {}
  if (!url || url.protocol !== "https:") return { error: "Paste the recording's full share link, starting https://." };
  if (shareLink.length > 2000) return { error: "That link is too long." };
  if (!grade) return { error: "Choose the form." };
  if (!lesson || lesson.length > 100) return { error: "Give the lesson a name, e.g. F4 PHY DEC L2." };
  if (!DAY.test(day)) return { error: "Choose the class date." };
  if (!TIME.test(startTime)) return { error: "Enter the start time, e.g. 19:30." };
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) return { error: "Enter how many minutes it lasts." };
  if (!DAY.test(deletesOn)) return { error: "Choose the day Zoom deletes it." };
  if (deletesOn <= day) return { error: "Zoom deletes it after the class, so pick a later day." };

  const [gradeRow, subjectRow, existing] = await Promise.all([
    prisma.grade.findUnique({ where: { name: grade }, select: { name: true } }),
    prisma.subject.findUnique({ where: { name: subjectTyped }, select: { name: true } }),
    prisma.classRecording.findUnique({ where: { shareLink }, select: { centreId: true } }),
  ]);
  if (!gradeRow) return { error: "Choose a form from the list." };
  if (!subjectRow) return { error: "Choose a subject from the list." };
  // A teacher adds recordings in their own subjects only, as with question sets.
  if (!isStaff(session) || !canEditSubject(await editableSubjects(session), subjectRow.name)) {
    return { error: `${subjectRow.name} is not one of your subjects. Ask an admin to add it on the Staff page.` };
  }
  if (existing && existing.centreId !== centre.id) {
    return { error: "This Zoom link is already filed under another centre." };
  }

  // Same class as the CSV would make it, so "latest of its class" pricing
  // counts both. An existing recording of this form and subject decides the
  // name if there is one; otherwise it is worked out the CSV's way.
  const sameClass = await prisma.classRecording.findFirst({
    where: { centreId: centre.id, grade: gradeRow.name, subject: subjectRow.name },
    orderBy: { day: "desc" },
    select: { className: true },
  });
  const data = {
    centreId: centre.id,
    grade: gradeRow.name,
    subject: subjectRow.name,
    className: sameClass?.className ?? classNameFor(gradeRow.name, subjectRow.name),
    lesson,
    day,
    startTime,
    minutes,
    deletesOn,
  };
  const saved = await prisma.classRecording.upsert({
    where: { shareLink },
    create: { shareLink, ...data, uploadedById: session?.user.id ?? null },
    update: data,
    select: { id: true },
  });
  if (session) {
    await logActivity(
      session,
      existing ? "recording.update" : "recording.create",
      `${existing ? "Updated" : "Added"} recording "${lesson}" (${gradeRow.name} ${subjectRow.name}, ${day}) at ${centre.name}`,
      saved.id
    );
  }

  refresh();
  return {
    success: existing
      ? `Updated "${lesson}" - it was already here.`
      : `Added "${lesson}". ${gradeRow.name} ${subjectRow.name} students at ${centre.name} can exchange for it now.`,
  };
}
