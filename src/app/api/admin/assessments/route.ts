import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireRole } from "@/lib/auth/authorization";
import { assertTeacherCanAccessStudent, getTeacherClassIds, getTeacherSubjectScopes } from "@/lib/auth/teacher-access";

const assessmentSchema = z.object({
  studentId: z.string().min(1), academicYearId: z.string().min(1), classId: z.string().min(1), classSubjectId: z.string().min(1),
  type: z.literal("ماهانه").default("ماهانه"), title: z.string().trim().min(1).max(150),
  assessmentDate: z.string().datetime(), score: z.coerce.number().min(0).max(20), description: z.string().trim().max(500).optional().nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    await requirePermission("grades.view");
    const params = new URL(request.url).searchParams;
    const studentId = params.get("studentId") || undefined;
    const academicYearId = params.get("academicYearId") || undefined;
    const classIds = session.user.role === "TEACHER" ? await getTeacherClassIds(session.user.id, academicYearId) : null;

    if (session.user.role === "TEACHER" && classIds?.length === 0) {
      return NextResponse.json({ assessments: [] });
    }

    const teacherSubjectScope = session.user.role === "TEACHER"
      ? await getTeacherSubjectScopes(session.user.id, academicYearId)
      : [];

    const assessments = await prisma.studentAssessment.findMany({
      where: {
        ...(studentId ? { studentId } : {}), ...(academicYearId ? { academicYearId } : {}),
        ...(classIds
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
      orderBy: [{ assessmentDate: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ assessments: assessments.map((item) => ({ ...item, score: item.score.toString() })) });
  } catch (error) {
    console.error("GET /api/admin/assessments error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز دسترسی به ارزیابی‌ها را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در دریافت ارزیابی‌ها." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    await requirePermission("grades.manage");
    const parsed = assessmentSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات ارزیابی معتبر نیست." }, { status: 400 });
    const data = parsed.data;

    const { resolveGradeEntryContext } = await import("@/lib/academic/grade-entry");
    const context = await resolveGradeEntryContext({ studentId: data.studentId, academicYearId: data.academicYearId, classId: data.classId, classSubjectId: data.classSubjectId, ...(session.user.role === "TEACHER" ? { teacherId: session.user.id } : {}) });

    const assessment = await prisma.studentAssessment.create({ data: { studentId: data.studentId, academicYearId: data.academicYearId, classSubjectId: data.classSubjectId, subject: context.subject.name, type: data.type, title: data.title, assessmentDate: new Date(data.assessmentDate), score: data.score, teacherId: session.user.id, description: data.description || null } });
    return NextResponse.json({ ...assessment, score: assessment.score.toString() });
  } catch (error) {
    console.error("POST /api/admin/assessments error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز ثبت ارزیابی را ندارید." }, { status: 403 });
    if (error instanceof Error && error.message === "TEACHER_CLASS_FORBIDDEN") return NextResponse.json({ error: "این دانش‌آموز در یکی از کلاس‌های شما نیست." }, { status: 403 });
    if (error instanceof Error && error.message === "TEACHER_SUBJECT_FORBIDDEN") return NextResponse.json({ error: "این درس برای این کلاس به شما تخصیص داده نشده است." }, { status: 403 });
    if (error instanceof Error && error.message === "INVALID_GRADE_CONTEXT") return NextResponse.json({ error: "ترکیب سال، کلاس، درس و دانش‌آموز معتبر نیست." }, { status: 400 });
    return NextResponse.json({ error: "ثبت ارزیابی انجام نشد." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    await requirePermission("grades.manage");
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "شناسه ارزیابی الزامی است." }, { status: 400 });
    const existing = await prisma.studentAssessment.findUnique({ where: { id }, select: { id: true, studentId: true, academicYearId: true, subject: true } });
    if (!existing) return NextResponse.json({ error: "ارزیابی موردنظر پیدا نشد." }, { status: 404 });
    if (session.user.role === "TEACHER") await assertTeacherCanAccessStudent({ teacherId: session.user.id, studentId: existing.studentId, academicYearId: existing.academicYearId, subject: existing.subject });
    await prisma.studentAssessment.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/assessments error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز حذف ارزیابی‌ها را ندارید." }, { status: 403 });
    if (error instanceof Error && error.message === "TEACHER_CLASS_FORBIDDEN") return NextResponse.json({ error: "این دانش‌آموز در یکی از کلاس‌های شما نیست." }, { status: 403 });
    return NextResponse.json({ error: "حذف ارزیابی انجام نشد." }, { status: 500 });
  }
}
