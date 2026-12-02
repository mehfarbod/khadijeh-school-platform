import { NextResponse } from "next/server";

import { requireRole } from "@/lib/auth/authorization";
import { prisma } from "@/lib/prisma";

function authError(error: unknown) {
  if (error instanceof Error && error.message === "UNAUTHORIZED") {
    return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
  }
  if (error instanceof Error && error.message === "FORBIDDEN") {
    return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 403 });
  }
  return null;
}

export async function GET() {
  try {
    await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);

    const [
      academicYears, classes, subjects, classSubjects, teacherAssignments,
      students, enrollments, staff, staffAccounts,
      classesWithoutSubjects, classSubjectsWithoutTeachers,
      studentsWithoutEnrollments, staffWithoutAccounts,
      legacyTeacherTotal, legacyTeacherUnlinked, legacyTeacherMissingSubject,
      legacyGradeTotal, legacyGradeUnlinked, legacyGradeMissingSubject,
      legacyAssessmentTotal, legacyAssessmentUnlinked, legacyAssessmentMissingSubject,
    ] = await Promise.all([
      prisma.academicYear.count(),
      prisma.class.count(),
      prisma.subject.count(),
      prisma.classSubject.count(),
      prisma.teacherClassAssignment.count(),
      prisma.student.count(),
      prisma.studentEnrollment.count(),
      prisma.staff.count(),
      prisma.staff.count({ where: { user: { isNot: null } } }),
      prisma.class.findMany({
        where: { isActive: true, subjectAssignments: { none: { isActive: true } } },
        select: { id: true, name: true, grade: true },
        orderBy: [{ grade: "asc" }, { name: "asc" }],
      }),
      prisma.classSubject.findMany({
        where: {
          isActive: true,
          class: { isActive: true },
          subject: { isActive: true },
          teacherAssignments: { none: {} },
        },
        select: {
          id: true,
          subject: { select: { name: true } },
          class: { select: { name: true, academicYear: { select: { title: true } } } },
        },
        orderBy: [{ class: { name: "asc" } }, { subject: { name: "asc" } }],
      }),
      prisma.student.findMany({
        where: { isActive: true, enrollments: { none: {} } },
        select: { id: true, firstName: true, lastName: true },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      }),
      prisma.staff.findMany({
        where: { isActive: true, user: null },
        select: { id: true, firstName: true, lastName: true },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      }),
      prisma.teacherClassAssignment.count(),
      prisma.teacherClassAssignment.count({ where: { classSubjectId: null } }),
      prisma.teacherClassAssignment.count({ where: { classSubjectId: null, OR: [{ subject: null }, { subject: "" }] } }),
      prisma.studentGrade.count(),
      prisma.studentGrade.count({ where: { classSubjectId: null } }),
      prisma.studentGrade.count({ where: { classSubjectId: null, subject: "" } }),
      prisma.studentAssessment.count(),
      prisma.studentAssessment.count({ where: { classSubjectId: null } }),
      prisma.studentAssessment.count({ where: { classSubjectId: null, subject: "" } }),
    ]);

    const legacy = (total: number, unlinked: number, missingSubject: number) => ({
      total,
      linked: total - unlinked,
      unlinked,
      reasons: [
        { label: "نام درس خالی است", count: missingSubject },
        {
          label: "تطبیق قطعی با درس کلاس ممکن نبوده یا چند تطبیق محتمل وجود داشته است",
          count: Math.max(0, unlinked - missingSubject),
        },
      ].filter((reason) => reason.count > 0),
    });

    return NextResponse.json({
      sections: {
        academicYears, classes, subjects, classSubjects, teacherAssignments,
        students, enrollments, staff, staffAccounts,
      },
      missing: {
        classesWithoutSubjects: classesWithoutSubjects.length,
        classSubjectsWithoutTeachers: classSubjectsWithoutTeachers.length,
        studentsWithoutEnrollments: studentsWithoutEnrollments.length,
        staffWithoutAccounts: staffWithoutAccounts.length,
      },
      missingDetails: {
        classesWithoutSubjects,
        classSubjectsWithoutTeachers: classSubjectsWithoutTeachers.map((assignment) => ({
          id: assignment.id,
          className: assignment.class.name,
          subjectName: assignment.subject.name,
          academicYear: assignment.class.academicYear.title,
        })),
        studentsWithoutEnrollments,
        staffWithoutAccounts,
      },
      legacy: {
        teacherAssignments: legacy(legacyTeacherTotal, legacyTeacherUnlinked, legacyTeacherMissingSubject),
        grades: legacy(legacyGradeTotal, legacyGradeUnlinked, legacyGradeMissingSubject),
        assessments: legacy(legacyAssessmentTotal, legacyAssessmentUnlinked, legacyAssessmentMissingSubject),
      },
    });
  } catch (error) {
    const response = authError(error);
    if (response) return response;
    console.error("School setup status could not be loaded.");
    return NextResponse.json({ error: "دریافت وضعیت راه‌اندازی انجام نشد." }, { status: 500 });
  }
}
