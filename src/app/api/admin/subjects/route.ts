import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requirePermission, requireRole } from "@/lib/auth/authorization";

const subjectSchema = z.object({ name: z.string().trim().min(1).max(100) }).strict();

export async function GET() {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    if (session.user.role !== "TEACHER") await requirePermission("grades.view");
    const subjects = await prisma.subject.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }] });
    return NextResponse.json(subjects);
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مشاهده درس‌ها را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در دریافت فهرست درس‌ها." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    await requirePermission("grades.manage");
    const parsed = subjectSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "نام درس معتبر نیست." }, { status: 400 });
    const name = parsed.data.name;
    const subject = await prisma.subject.create({ data: { name, normalizedName: name } });
    return NextResponse.json(subject, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return NextResponse.json({ error: "این درس قبلاً ثبت شده است." }, { status: 409 });
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت درس‌ها را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "ایجاد درس انجام نشد." }, { status: 500 });
  }
}
