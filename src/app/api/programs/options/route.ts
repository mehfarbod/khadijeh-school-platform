import { NextResponse } from "next/server";

import { requirePermission } from "@/lib/auth/authorization";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requirePermission("programs.manage");

    const [academicYears, classes] = await Promise.all([
      prisma.academicYear.findMany({
        orderBy: [{ isCurrent: "desc" }, { title: "desc" }],
        select: { id: true, title: true, isCurrent: true },
      }),
      prisma.class.findMany({
        orderBy: [{ academicYear: { isCurrent: "desc" } }, { grade: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          grade: true,
          academicField: true,
          academicYearId: true,
          isActive: true,
        },
      }),
    ]);

    return NextResponse.json({ academicYears, classes });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }
    if (message === "FORBIDDEN") {
      return NextResponse.json({ error: "شما مجوز مدیریت برنامه‌های آموزشی را ندارید." }, { status: 403 });
    }
    console.error("Program schedule options could not be loaded.");
    return NextResponse.json({ error: "خطا در دریافت سال‌های تحصیلی و کلاس‌ها." }, { status: 500 });
  }
}
