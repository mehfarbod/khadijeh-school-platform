import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/authorization";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requirePermission("programs.manage");
    const [staff, students] = await Promise.all([
      prisma.staff.findMany({
        where: { isActive: true, position: "معلم" },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        select: { id: true, firstName: true, lastName: true, subject: true },
      }),
      prisma.student.findMany({
        where: { isActive: true },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        select: { id: true, firstName: true, lastName: true },
      }),
    ]);
    return NextResponse.json({ staff, students });
  } catch (error) {
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? "مجوز مدیریت گروه‌های علمی را ندارید." : "خطا در دریافت اعضا" }, { status });
  }
}
