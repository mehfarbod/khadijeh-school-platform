import { prisma } from "@/lib/prisma";

export async function resolveGradeEntryContext(options: {
  studentId: string;
  academicYearId: string;
  classSubjectId: string;
  teacherId?: string;
}) {
  const classSubject = await prisma.classSubject.findFirst({
    where: {
      id: options.classSubjectId,
      isActive: true,
      subject: { isActive: true },
      class: {
        isActive: true,
        academicYearId: options.academicYearId,
        enrollments: {
          some: {
            studentId: options.studentId,
            academicYearId: options.academicYearId,
            student: { isActive: true },
          },
        },
      },
      ...(options.teacherId
        ? { teacherAssignments: { some: { teacherId: options.teacherId } } }
        : {}),
    },
    select: {
      id: true,
      classId: true,
      subject: { select: { id: true, name: true } },
    },
  });

  if (!classSubject) throw new Error("INVALID_GRADE_CONTEXT");
  return classSubject;
}
