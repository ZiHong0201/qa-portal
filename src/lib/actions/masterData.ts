"use server";

import { z } from "zod";
import { revalidatePath, updateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireSuperAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { FormState } from "./auth";
import { logActivity } from "@/lib/activity.server";


const nameSchema = z.string().trim().min(1, "Name is required").max(100);

export async function createGrade(_prevState: FormState, formData: FormData): Promise<FormState> {
  const session = await requireSuperAdmin();

  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const existing = await prisma.grade.findUnique({ where: { name: parsed.data } });
  if (existing) {
    return { error: "That grade already exists." };
  }

  const count = await prisma.grade.count();
  const grade = await prisma.grade.create({ data: { name: parsed.data, order: count } });
  await logActivity(session, "master-data.create", `Added grade "${grade.name}"`, grade.id);

  updateTag(CACHE_TAGS.masterData);
  revalidatePath("/admin/master-data");
  return {};
}

export async function deleteGrade(gradeId: string) {
  const session = await requireSuperAdmin();

  const grade = await prisma.grade.findUnique({ where: { id: gradeId } });
  if (!grade) return;

  const [setCount, studentCount] = await Promise.all([
    prisma.questionSetGrade.count({ where: { grade: grade.name } }),
    prisma.user.count({ where: { role: "STUDENT", grade: grade.name } }),
  ]);
  if (setCount > 0 || studentCount > 0) {
    throw new Error(
      `"${grade.name}" is still used by ${setCount} question set(s) and ${studentCount} student(s) and can't be deleted.`
    );
  }

  await prisma.grade.delete({ where: { id: gradeId } });
  await logActivity(session, "master-data.delete", `Deleted grade "${grade.name}"`, gradeId);
  updateTag(CACHE_TAGS.masterData);
  revalidatePath("/admin/master-data");
}

export async function createSubject(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireSuperAdmin();

  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const existing = await prisma.subject.findUnique({ where: { name: parsed.data } });
  if (existing) {
    return { error: "That subject already exists." };
  }

  const subject = await prisma.subject.create({ data: { name: parsed.data } });
  await logActivity(session, "master-data.create", `Added subject "${subject.name}"`, subject.id);

  updateTag(CACHE_TAGS.masterData);
  revalidatePath("/admin/master-data");
  return {};
}

export async function deleteSubject(subjectId: string) {
  const session = await requireSuperAdmin();

  const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!subject) return;

  const [setCount, studentCount] = await Promise.all([
    prisma.questionSet.count({ where: { subject: subject.name } }),
    prisma.studentSubject.count({ where: { subject: subject.name } }),
  ]);
  if (setCount > 0 || studentCount > 0) {
    throw new Error(
      `"${subject.name}" is still used by ${setCount} question set(s) and ${studentCount} student(s) and can't be deleted.`
    );
  }

  // A teacher assigned the subject is no reason to keep it: nothing would be
  // left in it for them to edit. Their assignment goes with it.
  await prisma.$transaction([
    prisma.teacherSubject.deleteMany({ where: { subject: subject.name } }),
    prisma.subject.delete({ where: { id: subjectId } }),
  ]);
  await logActivity(session, "master-data.delete", `Deleted subject "${subject.name}"`, subjectId);
  updateTag(CACHE_TAGS.masterData);
  revalidatePath("/admin/master-data");
}

export async function createCentre(_prevState: FormState, formData: FormData): Promise<FormState> {
  const session = await requireSuperAdmin();

  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const existing = await prisma.centre.findUnique({ where: { name: parsed.data } });
  if (existing) {
    return { error: "That centre already exists." };
  }

  const count = await prisma.centre.count();
  const centre = await prisma.centre.create({ data: { name: parsed.data, order: count } });
  await logActivity(session, "master-data.create", `Added centre "${centre.name}"`, centre.id);

  updateTag(CACHE_TAGS.masterData);
  revalidatePath("/admin/master-data");
  return {};
}

// Centres are referenced by id, so a rename moves nobody and changes nothing
// but the name shown everywhere.
export async function renameCentre(
  centreId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireSuperAdmin();

  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const clash = await prisma.centre.findUnique({ where: { name: parsed.data } });
  if (clash && clash.id !== centreId) {
    return { error: "That centre already exists." };
  }

  const before = await prisma.centre.findUnique({ where: { id: centreId }, select: { name: true } });
  await prisma.centre.update({ where: { id: centreId }, data: { name: parsed.data } });
  await logActivity(
    session,
    "master-data.update",
    before && before.name !== parsed.data
      ? `Renamed centre "${before.name}" to "${parsed.data}"`
      : `Saved centre "${parsed.data}"`,
    centreId
  );

  updateTag(CACHE_TAGS.masterData);
  revalidatePath("/admin", "layout");
  return {};
}

/**
 * Refused while anyone or anything still belongs to the centre. The database
 * would otherwise take the students out of it and, worse, a gift kept to this
 * centre alone would lose its only centre row - which means every centre - and
 * turn up at the other one.
 */
export async function deleteCentre(centreId: string) {
  const session = await requireSuperAdmin();

  const centre = await prisma.centre.findUnique({
    where: { id: centreId },
    include: {
      _count: {
        select: { students: true, teachers: true, catalogueItems: true, announcements: true, popupAds: true },
      },
    },
  });
  if (!centre) return;

  const c = centre._count;
  const uses = c.students + c.teachers + c.catalogueItems + c.announcements + c.popupAds;
  if (uses > 0) {
    throw new Error(
      `"${centre.name}" still has ${c.students} student(s), ${c.teachers} teacher(s), ` +
        `${c.catalogueItems} gift(s) and ${c.announcements + c.popupAds} notice(s) and can't be deleted.`
    );
  }

  // A request naming it simply loses the suggestion; whoever approves it picks.
  await prisma.centre.delete({ where: { id: centreId } });
  await logActivity(session, "master-data.delete", `Deleted centre "${centre.name}"`, centreId);
  updateTag(CACHE_TAGS.masterData);
  revalidatePath("/admin/master-data");
}
