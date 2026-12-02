import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requirePermission, requireRole } from "@/lib/auth/authorization";

const academicYearSchema = z.object({
  title: z.string().trim().min(1, "عنوان سال تحصیلی الزامی است."),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  isCurrent: z.boolean().optional().default(false),
});

export async function GET() {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    if (session.user.role !== "TEACHER") {
      await requirePermission("academic_years.manage");
    }

    const academicYears = await prisma.academicYear.findMany({
      orderBy: { title: "desc" },
    });

    return NextResponse.json(academicYears);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    if (status === 500) console.error("Academic-year listing failed internally.");

    return NextResponse.json(
      {
        error:
          status === 401
            ? "ابتدا وارد حساب کاربری خود شوید."
            : status === 403
              ? "شما مجوز مشاهده سال‌های تحصیلی را ندارید."
              : "خطا در دریافت سال‌های تحصیلی.",
      },
      { status },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requirePermission("academic_years.manage");

    const body = await request.json();

    const result = academicYearSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          error: "اطلاعات واردشده معتبر نیست.",
          details: result.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { title, startDate, endDate, isCurrent } = result.data;

    const existingYear = await prisma.academicYear.findUnique({
      where: { title },
    });

    if (existingYear) {
      return NextResponse.json(
        { error: "این سال تحصیلی قبلاً ثبت شده است." },
        { status: 409 },
      );
    }

    if (isCurrent) {
      await prisma.academicYear.updateMany({
        where: { isCurrent: true },
        data: { isCurrent: false },
      });
    }

    const academicYear = await prisma.academicYear.create({
      data: {
        title,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        isCurrent,
      },
    });

    return NextResponse.json(academicYear, { status: 201 });
  } catch (error) {
    console.error("POST /api/academic-years error:", error);

    return NextResponse.json(
      { error: "خطا در ایجاد سال تحصیلی." },
      { status: 500 },
    );
  }
}
