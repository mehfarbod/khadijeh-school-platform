import { prisma } from "@/lib/prisma";

export async function resolveGradeEntryContext(options: {
  studentId: string;
  academicYearId: string;
  classId: string;
  classSubjectId: string;
  teacherId?: string;
}) {
  const classSubject = await prisma.classSubject.findFirst({
    where: {
      id: options.classSubjectId,
      classId: options.classId,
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
    },
    select: {
      id: true,
      classId: true,
      subject: { select: { id: true, name: true } },
    },
  });

  if (!classSubject) throw new Error("INVALID_GRADE_CONTEXT");

  if (options.teacherId) {
    const teacherAssignment = await prisma.teacherClassAssignment.findFirst({
      where: {
        teacherId: options.teacherId,
        classId: options.classId,
        classSubjectId: classSubject.id,
        class: {
          isActive: true,
          academicYearId: options.academicYearId,
        },
      },
      select: { id: true },
    });

    if (!teacherAssignment) throw new Error("TEACHER_SUBJECT_FORBIDDEN");
  }

  return classSubject;
}
