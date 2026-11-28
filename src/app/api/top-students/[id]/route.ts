import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/authorization";

type RouteContext = { params: Promise<{ id: string }> };

const updateTopStudentSchema = z.object({
  studentId: z.string().trim().min(1).optional(),
  academicYearId: z.string().trim().min(1).optional(),
  classId: z.string().trim().min(1).optional(),
  grade: z.string().trim().min(1).max(50).optional(),
  rank: z.number().int().min(1).max(3).optional(),
  achievement: z.string().trim().min(1).max(500).optional(),
  category: z.string().trim().max(100).nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    await requirePermission("top_students.manage");
    const { id } = await context.params;
    const result = updateTopStudentSchema.safeParse(await request.json());

    if (!result.success) {
      return NextResponse.json(
        { error: "اطلاعات واردشده معتبر نیست.", details: result.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = result.data;
    const student = await prisma.$transaction(async (tx) => {
      const existing = await tx.topStudent.findUnique({
        where: { id },
        select: { id: true, className: true, rank: true },
      });
      if (!existing) throw new Error("NOT_FOUND");

      const selectionProvided =
        data.studentId !== undefined ||
        data.academicYearId !== undefined ||
        data.classId !== undefined ||
        data.grade !== undefined ||
        data.rank !== undefined;
      const requiresEnrollmentValidation = selectionProvided || (existing.className !== null && existing.rank !== null);

      let verifiedData: {
        firstName: string;
        lastName: string;
        academicYear: string;
        grade: string;
        className: string;
        rank: number;
      } | null = null;

      if (requiresEnrollmentValidation) {
        if (!data.studentId || !data.academicYearId || !data.classId || !data.grade || data.rank === undefined) {
          throw new Error("INCOMPLETE_SELECTION");
        }

        const enrollment = await tx.studentEnrollment.findFirst({
          where: {
            studentId: data.studentId,
            academicYearId: data.academicYearId,
            classId: data.classId,
            grade: data.grade,
            student: { isActive: true },
            class: { is: { isActive: true } },
          },
          select: {
            student: { select: { firstName: true, lastName: true } },
            academicYear: { select: { title: true } },
            class: { select: { name: true } },
          },
        });
        if (!enrollment?.class) throw new Error("INVALID_ENROLLMENT");

        const occupied = await tx.topStudent.findFirst({
          where: {
            id: { not: id },
            academicYear: enrollment.academicYear.title,
            grade: data.grade,
            className: enrollment.class.name,
            rank: data.rank,
            isActive: true,
          },
          select: { id: true },
        });
        if (occupied) throw new Error("RANK_OCCUPIED");

        verifiedData = {
          firstName: enrollment.student.firstName,
          lastName: enrollment.student.lastName,
          academicYear: enrollment.academicYear.title,
          grade: data.grade,
          className: enrollment.class.name,
          rank: data.rank,
        };
      }

      return tx.topStudent.update({
        where: { id },
        data: {
          ...(verifiedData ?? {}),
          ...(data.achievement !== undefined && { achievement: data.achievement }),
          ...(data.category !== undefined && { category: data.category || null }),
          ...(data.isActive !== undefined && { isActive: data.isActive }),
        },
      });
    }, { isolationLevel: "Serializable" });

    return NextResponse.json(student);
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "شما مجوز انجام این عملیات را ندارید." }, { status: 403 });
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return NextResponse.json({ error: "رکورد موردنظر یافت نشد." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "INCOMPLETE_SELECTION") {
      return NextResponse.json({ error: "سال تحصیلی، پایه، کلاس و دانش‌آموز را کامل انتخاب کنید." }, { status: 400 });
    }
    if (error instanceof Error && error.message === "INVALID_ENROLLMENT") {
      return NextResponse.json(
        { error: "دانش‌آموز انتخاب‌شده ثبت‌نام فعال و معتبری در این کلاس و سال تحصیلی ندارد." },
        { status: 400 }
      );
    }
    if (
      (error instanceof Error && error.message === "RANK_OCCUPIED") ||
      (typeof error === "object" && error !== null && "code" in error && error.code === "P2034")
    ) {
      return NextResponse.json(
        { error: "این رتبه برای پایه، کلاس و سال تحصیلی انتخاب‌شده قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    console.error("PATCH /api/top-students/[id] error:", error);
    return NextResponse.json({ error: "خطا در ویرایش دانش‌آموز برتر" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    await requirePermission("top_students.manage");
    const { id } = await context.params;
    await prisma.topStudent.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "شما مجوز انجام این عملیات را ندارید." }, { status: 403 });
    }

    console.error("DELETE /api/top-students/[id] error:", error);
    return NextResponse.json({ error: "خطا در حذف دانش‌آموز برتر" }, { status: 500 });
  }
}
