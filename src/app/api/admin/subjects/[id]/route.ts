import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requirePermission, requireRole } from "@/lib/auth/authorization";

const schema = z.object({ name: z.string().trim().min(1).max(100).optional(), isActive: z.boolean().optional() }).strict();
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  try {
    await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    await requirePermission("grades.manage");
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات درس معتبر نیست." }, { status: 400 });
    const { id } = await context.params;
    const data = parsed.data.name === undefined ? parsed.data : { ...parsed.data, normalizedName: parsed.data.name };
    const subject = await prisma.subject.update({ where: { id }, data });
    return NextResponse.json(subject);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return NextResponse.json({ error: "درس دیگری با این نام وجود دارد." }, { status: 409 });
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت درس‌ها را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "ویرایش درس انجام نشد." }, { status: 500 });
  }
}
