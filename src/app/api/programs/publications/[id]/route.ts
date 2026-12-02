import { NextRequest, NextResponse } from "next/server";

import { requirePermission } from "@/lib/auth/authorization";
import { prisma } from "@/lib/prisma";
import { schoolGroupPublicationUpdateSchema } from "@/lib/validation/school-group-publication";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  try {
    await requirePermission("programs.manage");
    const parsed = schoolGroupPublicationUpdateSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات محتوا معتبر نیست.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    const { id } = await context.params;
    const item = await prisma.schoolGroupPublication.update({
      where: { id },
      data: {
        ...parsed.data,
        ...(parsed.data.heldOn !== undefined ? { heldOn: parsed.data.heldOn ? new Date(parsed.data.heldOn) : null } : {}),
        ...(parsed.data.topics !== undefined ? { topics: parsed.data.topics || null } : {}),
        ...(parsed.data.decisions !== undefined ? { decisions: parsed.data.decisions || null } : {}),
      },
    });
    return NextResponse.json(item);
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت محتوای گروه‌ها را ندارید." }, { status: 403 });
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") return NextResponse.json({ error: "محتوای موردنظر پیدا نشد." }, { status: 404 });
    return NextResponse.json({ error: "ویرایش محتوای گروه انجام نشد." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  try {
    await requirePermission("programs.manage");
    const { id } = await context.params;
    await prisma.schoolGroupPublication.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت محتوای گروه‌ها را ندارید." }, { status: 403 });
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") return NextResponse.json({ error: "محتوای موردنظر پیدا نشد." }, { status: 404 });
    return NextResponse.json({ error: "حذف محتوای گروه انجام نشد." }, { status: 500 });
  }
}
