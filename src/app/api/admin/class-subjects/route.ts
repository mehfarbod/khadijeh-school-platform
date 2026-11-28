import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requirePermission, requireRole } from "@/lib/auth/authorization";

const createSchema = z.object({ classId: z.string().min(1), subjectId: z.string().min(1) }).strict();

export async function GET(request: NextRequest) {
  try {
    const session = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    const classId = new URL(request.url).searchParams.get("classId") || undefined;
    if (session.user.role !== "TEACHER") await requirePermission("grades.view");
    const items = await prisma.classSubject.findMany({
      where: {
        ...(classId ? { classId } : {}),
        isActive: true,
        subject: { isActive: true },
        ...(session.user.role === "TEACHER" ? { teacherAssignments: { some: { teacherId: session.user.id } } } : {}),
      },
      include: { subject: true, class: { include: { academicYear: true } } },
      orderBy: [{ class: { name: "asc" } }, { subject: { name: "asc" } }],
    });
    return NextResponse.json(items);
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مشاهده دروس کلاس را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در دریافت دروس کلاس." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    await requirePermission("grades.manage");
    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "کلاس و درس معتبر الزامی است." }, { status: 400 });
    const [schoolClass, subject] = await Promise.all([
      prisma.class.findFirst({ where: { id: parsed.data.classId, isActive: true }, select: { id: true } }),
      prisma.subject.findFirst({ where: { id: parsed.data.subjectId, isActive: true }, select: { id: true } }),
    ]);
    if (!schoolClass || !subject) return NextResponse.json({ error: "کلاس یا درس انتخاب‌شده معتبر نیست." }, { status: 400 });
    const item = await prisma.classSubject.upsert({
      where: { classId_subjectId: parsed.data },
      create: parsed.data,
      update: { isActive: true },
      include: { subject: true, class: { include: { academicYear: true } } },
    });
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز تخصیص درس را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "تخصیص درس انجام نشد." }, { status: 500 });
  }
}
