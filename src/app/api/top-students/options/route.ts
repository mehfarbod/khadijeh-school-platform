import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/authorization";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requirePermission("top_students.manage");

    const [academicYears, classes, students] = await Promise.all([
      prisma.academicYear.findMany({
        orderBy: { title: "desc" },
        select: { id: true, title: true, isCurrent: true },
      }),
      prisma.class.findMany({
        where: { isActive: true, academicField: { not: null } },
        orderBy: [{ academicYear: { title: "desc" } }, { grade: "asc" }, { name: "asc" }],
        select: { id: true, academicYearId: true, grade: true, academicField: true, name: true },
      }),
      prisma.student.findMany({
        where: {
          isActive: true,
          enrollments: { some: { classId: { not: null }, class: { is: { isActive: true } } } },
        },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          enrollments: {
            where: { classId: { not: null }, class: { is: { isActive: true } } },
            select: { academicYearId: true, grade: true, classId: true },
          },
        },
      }),
    ]);

    return NextResponse.json({ academicYears, classes, students });
  } catch (error) {
    const status =
      error instanceof Error && error.message === "UNAUTHORIZED"
        ? 401
        : error instanceof Error && error.message === "FORBIDDEN"
          ? 403
          : 500;

    return NextResponse.json(
      {
        error:
          status === 403
            ? "مجوز مدیریت دانش‌آموزان برتر را ندارید."
            : "خطا در دریافت گزینه‌های فرم",
      },
      { status }
    );
  }
}
