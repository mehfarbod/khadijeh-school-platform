import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireRole } from "@/lib/auth/authorization";
import { assertTeacherCanAccessStudent, getTeacherClassIds, getTeacherSubjectScopes } from "@/lib/auth/teacher-access";

const gradeSchema = z.object({
  studentId: z.string().min(1),
  academicYearId: z.string().min(1),
  classId: z.string().min(1),
  classSubjectId: z.string().min(1),
  term: z.enum(["مستمر نوبت اول", "نوبت اول", "مستمر نوبت دوم", "نوبت دوم"]),
  score: z.coerce.number().min(0).max(20),
  description: z.string().trim().max(500).optional().nullable(),
});

type GradeRead = {
  id: string;
  studentId: string;
  academicYearId: string;
  subject: string;
  term: string;
  score: { toString(): string };
  description: string | null;
};

export async function GET(request: NextRequest) {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    await requirePermission("grades.view");
    const { searchParams } = new URL(request.url);
    const academicYearId = searchParams.get("academicYearId") || undefined;
    const grade = searchParams.get("grade") || undefined;
    const className = searchParams.get("className") || undefined;
    const studentId = searchParams.get("studentId") || undefined;

    const teacherClassIds = session.user.role === "TEACHER"
      ? await getTeacherClassIds(session.user.id, academicYearId)
      : null;

    if (session.user.role === "TEACHER" && teacherClassIds?.length === 0) {
      return NextResponse.json({ academicYears: await prisma.academicYear.findMany({ orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }, { title: "desc" }] }), students: [], grades: [] });
    }

    const academicYears = await prisma.academicYear.findMany({
      orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }, { title: "desc" }],
    });

    const enrollmentFilter = {
      ...(academicYearId ? { academicYearId } : {}),
      ...(grade ? { grade } : {}),
      ...(className ? { className } : {}),
      ...(teacherClassIds ? { classId: { in: teacherClassIds } } : {}),
    };

    const students = await prisma.student.findMany({
      where: {
        isActive: true,
        ...(studentId ? { id: studentId } : {}),
        ...(academicYearId || grade || className || teacherClassIds
          ? { enrollments: { some: enrollmentFilter } }
          : {}),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        enrollments: {
          where: teacherClassIds
            ? { classId: { in: teacherClassIds }, ...(academicYearId ? { academicYearId } : {}) }
            : academicYearId ? { academicYearId } : undefined,
          select: { grade: true, className: true, classId: true, academicYearId: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });

    let grades: GradeRead[] = [];
    if (academicYearId || studentId) {
      const teacherSubjectScope = session.user.role === "TEACHER"
        ? await getTeacherSubjectScopes(session.user.id, academicYearId)
        : [];

      grades = await prisma.studentGrade.findMany({
        where: {
          ...(academicYearId ? { academicYearId } : {}),
          ...(studentId ? { studentId } : {}),
          ...(teacherClassIds
            ? {
                OR: teacherSubjectScope.map((assignment) => ({
                  academicYearId: assignment.academicYearId,
                  subject: assignment.subject,
                  student: {
                    enrollments: {
                      some: {
                        academicYearId: assignment.academicYearId,
                        classId: assignment.classId,
                      },
                    },
                  },
                })),
              }
            : {}),
        },
        select: { id: true, studentId: true, academicYearId: true, subject: true, term: true, score: true, description: true },
        orderBy: [{ subject: "asc" }, { term: "asc" }],
      });
    }

    return NextResponse.json({ academicYears, students, grades: grades.map((item) => ({ ...item, score: item.score.toString() })) });
  } catch (error) {
    console.error("GET /api/admin/grades error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز دسترسی به نمرات را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در دریافت اطلاعات نمرات." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    await requirePermission("grades.manage");
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "شناسه نمره الزامی است." }, { status: 400 });

    const existing = await prisma.studentGrade.findUnique({ where: { id }, select: { id: true, studentId: true, academicYearId: true, subject: true } });
    if (!existing) return NextResponse.json({ error: "نمره موردنظر پیدا نشد." }, { status: 404 });

    if (session.user.role === "TEACHER") {
      await assertTeacherCanAccessStudent({ teacherId: session.user.id, studentId: existing.studentId, academicYearId: existing.academicYearId, subject: existing.subject });
    }

    await prisma.studentGrade.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/grades error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز حذف نمرات را ندارید." }, { status: 403 });
    if (error instanceof Error && error.message === "TEACHER_CLASS_FORBIDDEN") return NextResponse.json({ error: "این دانش‌آموز در یکی از کلاس‌های شما نیست." }, { status: 403 });
    return NextResponse.json({ error: "حذف نمره انجام نشد." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    await requirePermission("grades.manage");
    const parsed = gradeSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات نمره معتبر نیست." }, { status: 400 });

    const data = parsed.data;
    const { resolveGradeEntryContext } = await import("@/lib/academic/grade-entry");
    const context = await resolveGradeEntryContext({ studentId: data.studentId, academicYearId: data.academicYearId, classId: data.classId, classSubjectId: data.classSubjectId, ...(session.user.role === "TEACHER" ? { teacherId: session.user.id } : {}) });

    const grade = await prisma.studentGrade.upsert({
      where: { studentId_classSubjectId_term: { studentId: data.studentId, classSubjectId: data.classSubjectId, term: data.term } },
      create: {
        studentId: data.studentId,
        academicYearId: data.academicYearId,
        classSubjectId: data.classSubjectId,
        subject: context.subject.name,
        term: data.term,
        score: data.score,
        teacherId: session.user.id,
        description: data.description || null,
      },
      update: { score: data.score, description: data.description || null, teacherId: session.user.id },
    });

    return NextResponse.json({ ...grade, score: grade.score.toString() });
  } catch (error) {
    console.error("POST /api/admin/grades error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز ثبت نمره را ندارید." }, { status: 403 });
    if (error instanceof Error && error.message === "TEACHER_CLASS_FORBIDDEN") return NextResponse.json({ error: "این دانش‌آموز در یکی از کلاس‌های شما نیست." }, { status: 403 });
    if (error instanceof Error && error.message === "TEACHER_SUBJECT_FORBIDDEN") return NextResponse.json({ error: "این درس برای این کلاس به شما تخصیص داده نشده است." }, { status: 403 });
    if (error instanceof Error && error.message === "INVALID_GRADE_CONTEXT") return NextResponse.json({ error: "ترکیب سال، کلاس، درس و دانش‌آموز معتبر نیست." }, { status: 400 });
    return NextResponse.json({ error: "ثبت نمره انجام نشد." }, { status: 500 });
  }
}
