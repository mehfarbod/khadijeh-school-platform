import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requirePermission, requireRole } from "@/lib/auth/authorization";

export async function GET(request: NextRequest) {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    if (session.user.role !== "TEACHER") await requirePermission("grades.view");
    const params = new URL(request.url).searchParams;
    const academicYearId = params.get("academicYearId") || undefined;
    const classId = params.get("classId") || undefined;

    const years = await prisma.academicYear.findMany({ orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }, { title: "desc" }] });
    const classes = academicYearId
      ? await prisma.class.findMany({
          where: {
            academicYearId,
            isActive: true,
            academicField: { not: null },
            ...(session.user.role === "TEACHER" ? { teacherAssignments: { some: { teacherId: session.user.id } } } : {}),
          },
          select: { id: true, name: true, grade: true, academicField: true },
          orderBy: [{ grade: "asc" }, { name: "asc" }],
        })
      : [];

    const selectedClassAllowed = classId && classes.some((item) => item.id === classId);
    const classSubjects = selectedClassAllowed
      ? await prisma.classSubject.findMany({
          where: {
            classId,
            isActive: true,
            subject: { isActive: true },
            ...(session.user.role === "TEACHER" ? { teacherAssignments: { some: { teacherId: session.user.id } } } : {}),
          },
          select: { id: true, subject: { select: { id: true, name: true } } },
          orderBy: { subject: { name: "asc" } },
        })
      : [];

    const students = selectedClassAllowed
      ? await prisma.student.findMany({
          where: { isActive: true, enrollments: { some: { academicYearId, classId } } },
          select: { id: true, firstName: true, lastName: true },
          orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        })
      : [];

    return NextResponse.json({ years, classes, classSubjects, students });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مشاهده اطلاعات ثبت نمره را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در دریافت اطلاعات ثبت نمره." }, { status: 500 });
  }
}
