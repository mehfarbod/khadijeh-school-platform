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
      prisma.class.count({ where: { subjectAssignments: { none: { isActive: true } } } }),
      prisma.classSubject.count({ where: { isActive: true, teacherAssignments: { none: {} } } }),
      prisma.student.count({ where: { enrollments: { none: {} } } }),
      prisma.staff.count({ where: { user: null } }),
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
        classesWithoutSubjects, classSubjectsWithoutTeachers,
        studentsWithoutEnrollments, staffWithoutAccounts,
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
