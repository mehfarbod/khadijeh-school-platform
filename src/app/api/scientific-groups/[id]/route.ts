import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/authorization";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).nullable().optional(),
  leaderStaffId: z.string().trim().min(1).nullable().optional(),
  studentIds: z.array(z.string().trim().min(1)).max(200),
  staffIds: z.array(z.string().trim().min(1)).max(50),
  isPublished: z.boolean(),
});

export async function PATCH(request: NextRequest, context: Context) {
  try {
    await requirePermission("programs.manage");
    const result = schema.safeParse(await request.json());
    if (!result.success) return NextResponse.json({ error: "اطلاعات گروه معتبر نیست.", details: result.error.flatten().fieldErrors }, { status: 400 });
    const { id } = await context.params;
    const data = result.data;
    const group = await prisma.$transaction(async (tx) => {
      if (data.leaderStaffId) {
        const leader = await tx.staff.findFirst({ where: { id: data.leaderStaffId, isActive: true, position: "معلم" }, select: { id: true } });
        if (!leader) throw new Error("INVALID_LEADER");
      }
      const studentIds = [...new Set(data.studentIds)];
      const staffIds = [...new Set(data.staffIds)];
      const [studentCount, staffCount] = await Promise.all([
        tx.student.count({ where: { id: { in: studentIds }, isActive: true } }),
        tx.staff.count({ where: { id: { in: staffIds }, isActive: true, position: "معلم" } }),
      ]);
      if (studentCount !== studentIds.length || staffCount !== staffIds.length) throw new Error("INVALID_MEMBERS");
      await tx.scientificGroupMember.deleteMany({ where: { groupId: id } });
      return tx.scientificGroup.update({
        where: { id },
        data: {
          name: data.name,
          description: data.description || null,
          leaderStaffId: data.leaderStaffId || null,
          isPublished: data.isPublished,
          members: { create: [...studentIds.map((studentId) => ({ studentId })), ...staffIds.map((staffId) => ({ staffId }))] },
        },
      });
    });
    return NextResponse.json(group);
  } catch (error) {
    const duplicate = typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : duplicate ? 409 : error instanceof Error && ["INVALID_LEADER", "INVALID_MEMBERS"].includes(error.message) ? 400 : 500;
    return NextResponse.json({ error: duplicate ? "گروهی با این نام قبلاً ثبت شده است." : status === 400 ? "مسئول یا اعضای انتخاب‌شده معتبر نیستند." : status === 403 ? "مجوز مدیریت گروه‌های علمی را ندارید." : "خطا در ویرایش گروه علمی" }, { status });
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  try {
    await requirePermission("programs.manage");
    const { id } = await context.params;
    await prisma.scientificGroup.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? "مجوز مدیریت گروه‌های علمی را ندارید." : "خطا در حذف گروه علمی" }, { status });
  }
}
