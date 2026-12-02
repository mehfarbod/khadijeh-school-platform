import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/authorization";
import { getScientificGroupAccess } from "@/lib/auth/scientific-group-access";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  name: z.string().trim().min(2, "نام گروه الزامی است.").max(150),
  description: z.string().trim().max(1000).nullable().optional(),
  leaderStaffId: z.string().trim().min(1).nullable().optional(),
  studentIds: z.array(z.string().trim().min(1)).max(200).default([]),
  staffIds: z.array(z.string().trim().min(1)).max(50).default([]),
  isPublished: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const admin = new URL(request.url).searchParams.get("publishedOnly") === "false";
    const access = admin ? await getScientificGroupAccess() : null;
    if (admin && !access?.canManage && !access?.staffId) throw new Error("FORBIDDEN");
    const groups = await prisma.scientificGroup.findMany({
      where: admin
        ? access?.canManage
          ? undefined
          : {
              OR: [
                { leaderStaffId: access?.staffId },
                { members: { some: { staffId: access?.staffId } } },
              ],
            }
        : { isPublished: true },
      orderBy: { name: "asc" },
      include: {
        leader: { select: { id: true, firstName: true, lastName: true, subject: true } },
        members: admin ? { select: { studentId: true, staffId: true, staff: { select: { id: true, firstName: true, lastName: true, subject: true } } } } : false,
        minutes: {
          where: admin ? undefined : { isPublished: true },
          orderBy: [{ heldOn: "desc" }, { createdAt: "desc" }],
        },
        _count: { select: { members: true } },
      },
    });
    return NextResponse.json(groups);
  } catch (error) {
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? "مجوز مدیریت گروه‌های علمی را ندارید." : "خطا در دریافت گروه‌های علمی" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requirePermission("programs.manage");
    const result = schema.safeParse(await request.json());
    if (!result.success) return NextResponse.json({ error: "اطلاعات گروه معتبر نیست.", details: result.error.flatten().fieldErrors }, { status: 400 });
    const data = result.data;
    const group = await prisma.$transaction(async (tx) => {
      if (data.leaderStaffId) {
        const leader = await tx.staff.findFirst({ where: { id: data.leaderStaffId, isActive: true, position: "معلم" }, select: { id: true } });
        if (!leader) throw new Error("INVALID_LEADER");
      }
      const [studentCount, staffCount] = await Promise.all([
        tx.student.count({ where: { id: { in: data.studentIds }, isActive: true } }),
        tx.staff.count({ where: { id: { in: data.staffIds }, isActive: true, position: "معلم" } }),
      ]);
      if (studentCount !== new Set(data.studentIds).size || staffCount !== new Set(data.staffIds).size) throw new Error("INVALID_MEMBERS");
      return tx.scientificGroup.create({
        data: {
          name: data.name,
          description: data.description || null,
          leaderStaffId: data.leaderStaffId || null,
          isPublished: data.isPublished ?? false,
          members: { create: [...[...new Set(data.studentIds)].map((studentId) => ({ studentId })), ...[...new Set(data.staffIds)].map((staffId) => ({ staffId }))] },
        },
      });
    });
    return NextResponse.json(group, { status: 201 });
  } catch (error) {
    const duplicate = typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : duplicate ? 409 : error instanceof Error && ["INVALID_LEADER", "INVALID_MEMBERS"].includes(error.message) ? 400 : 500;
    return NextResponse.json({ error: duplicate ? "گروهی با این نام قبلاً ثبت شده است." : status === 400 ? "مسئول یا اعضای انتخاب‌شده معتبر نیستند." : status === 403 ? "مجوز مدیریت گروه‌های علمی را ندارید." : "خطا در ایجاد گروه علمی" }, { status });
  }
}
