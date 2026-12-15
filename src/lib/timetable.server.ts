import { prisma } from "@/lib/prisma";
import type { TimetableSlot } from "@/lib/timetable";

/**
 * A student's weekly classes: their centre's, for their form and their
 * subjects. None for a student with no centre or form yet.
 */
export async function getStudentTimetable(student: {
  centreId: string | null;
  grade: string | null;
  subjects: string[];
}): Promise<TimetableSlot[]> {
  if (!student.centreId || !student.grade || student.subjects.length === 0) return [];
  return prisma.classSlot.findMany({
    where: {
      isActive: true,
      centreId: student.centreId,
      grade: student.grade,
      subject: { in: student.subjects },
    },
    orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
    select: { id: true, subject: true, weekday: true, startTime: true, endTime: true, teacher: true, place: true },
  });
}
