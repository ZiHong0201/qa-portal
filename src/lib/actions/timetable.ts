"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { canAssignCentre, requireAdmin, visibleCentreIds } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getGradeNames } from "@/lib/grades";
import { getSubjectNames } from "@/lib/subjects";
import { TIME_PATTERN, WEEKDAYS_EN } from "@/lib/timetable";
import { logActivity } from "@/lib/activity.server";
import type { FormState } from "./auth";

const optionalText = z
  .string()
  .trim()
  .max(60, "Keep the teacher and place to 60 characters each.")
  .transform((v) => v || null);

const slotSchema = z.object({
  centreId: z.string().min(1, "Choose a centre."),
  grade: z.string().trim().min(1, "Choose a form."),
  subject: z.string().trim().min(1, "Choose a subject."),
  weekday: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(TIME_PATTERN, "Enter a start time."),
  endTime: z.string().regex(TIME_PATTERN, "Enter an end time."),
  teacher: optionalText,
  place: optionalText,
});

/** "Form 4 Physics on Monday 16:00-18:00", naming a class in the activity log. */
function slotName(slot: { grade: string; subject: string; weekday: number; startTime: string; endTime: string }) {
  return `${slot.grade} ${slot.subject} on ${WEEKDAYS_EN[slot.weekday]} ${slot.startTime}-${slot.endTime}`;
}

function refresh() {
  revalidatePath("/admin/timetable");
  revalidatePath("/dashboard");
}

/** Adds a weekly class to a centre's timetable. */
export async function createClassSlot(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireAdmin();
  const parsed = slotSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;
  if (data.endTime <= data.startTime) return { error: "The class must end after it starts." };

  const [grades, subjects, visible] = await Promise.all([
    getGradeNames(),
    getSubjectNames(),
    visibleCentreIds(session),
  ]);
  if (!grades.includes(data.grade)) return { error: "Choose a form from the list." };
  if (!subjects.includes(data.subject)) return { error: "Choose a subject from the list." };
  if (!canAssignCentre(visible, data.centreId)) return { error: "Choose one of your own centres." };
  if (!(await prisma.centre.findUnique({ where: { id: data.centreId }, select: { id: true } }))) {
    return { error: "Choose a centre from the list." };
  }

  const created = await prisma.classSlot.create({ data });
  await logActivity(session, "timetable.create", `Added ${slotName(created)} to the timetable`, created.id);
  refresh();
  return {};
}

// The slot, if this admin may change it: a centre's admin only their own
// centres' classes.
async function ownSlot(slotId: string) {
  const session = await requireAdmin();
  const [slot, visible] = await Promise.all([
    prisma.classSlot.findUnique({ where: { id: slotId }, select: { centreId: true, isActive: true } }),
    visibleCentreIds(session),
  ]);
  return slot && canAssignCentre(visible, slot.centreId) ? { ...slot, session } : null;
}

/** Pauses a class (a term break) or brings it back. */
export async function toggleClassSlot(slotId: string): Promise<void> {
  const slot = await ownSlot(slotId);
  if (!slot) return;
  const updated = await prisma.classSlot.update({ where: { id: slotId }, data: { isActive: !slot.isActive } });
  await logActivity(slot.session, "timetable.update", `${updated.isActive ? "Resumed" : "Paused"} ${slotName(updated)}`, slotId);
  refresh();
}

/** Takes a class off the timetable for good. */
export async function deleteClassSlot(slotId: string): Promise<void> {
  const slot = await ownSlot(slotId);
  if (!slot) return;
  const deleted = await prisma.classSlot.delete({ where: { id: slotId } });
  await logActivity(slot.session, "timetable.delete", `Removed ${slotName(deleted)} from the timetable`, slotId);
  refresh();
}
