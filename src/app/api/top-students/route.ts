import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/authorization";

const createTopStudentSchema = z.object({
  studentId: z.string().trim().min(1, "انتخاب دانش‌آموز الزامی است."),
  academicYearId: z.string().trim().min(1, "انتخاب سال تحصیلی الزامی است."),
  classId: z.string().trim().min(1, "انتخاب کلاس الزامی است."),

  grade: z
    .string()
    .trim()
    .min(1, "پایه تحصیلی الزامی است.")
    .max(50, "پایه تحصیلی نامعتبر است."),

  achievement: z
    .string()
    .trim()
    .min(1, "دستاورد الزامی است.")
    .max(500, "توضیح دستاورد بیش از حد طولانی است."),

  category: z
    .string()
    .trim()
    .max(100, "دسته‌بندی بیش از حد طولانی است.")
    .nullable()
    .optional(),

  rank: z.number().int().min(1).max(3),

  isActive: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const activeOnly = searchParams.get("activeOnly") !== "false";

    if (!activeOnly) await requirePermission("top_students.manage");

    const students = await prisma.topStudent.findMany({
      where: activeOnly ? { isActive: true, className: { not: null }, rank: { in: [1, 2, 3] } } : undefined,
      orderBy: [
        { academicYear: "desc" },
        { className: "asc" },
        { rank: "asc" },
      ],
      select: activeOnly
        ? { id: true, firstName: true, lastName: true, grade: true, achievement: true, academicYear: true, className: true, rank: true }
        : undefined,
    });

    return NextResponse.json(students);
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "شما مجوز مدیریت دانش‌آموزان برتر را ندارید." }, { status: 403 });
    }

    return NextResponse.json(
      { error: "خطا در دریافت دانش‌آموزان برتر" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requirePermission("top_students.manage");

    const body = await request.json();

    const result = createTopStudentSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          error: "اطلاعات واردشده معتبر نیست.",
          details: result.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = result.data;

    const student = await prisma.$transaction(async (tx) => {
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
          academicYear: enrollment.academicYear.title,
          grade: data.grade,
          className: enrollment.class.name,
          rank: data.rank,
          isActive: true,
        },
        select: { id: true },
      });
      if (occupied) throw new Error("RANK_OCCUPIED");

      return tx.topStudent.create({
        data: {
          firstName: enrollment.student.firstName,
          lastName: enrollment.student.lastName,
          grade: data.grade,
          achievement: data.achievement,
          academicYear: enrollment.academicYear.title,
          category: data.category || null,
          className: enrollment.class.name,
          rank: data.rank,
          isActive: data.isActive ?? true,
        },
      });
    }, { isolationLevel: "Serializable" });

    return NextResponse.json(student, { status: 201 });
  } catch (error) {
    console.error("POST /api/top-students error:", error);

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

    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "احراز هویت الزامی است." },
        { status: 401 }
      );
    }

    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "شما مجوز انجام این عملیات را ندارید." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: "خطا در ایجاد دانش‌آموز برتر" },
      { status: 500 }
    );
  }
}
