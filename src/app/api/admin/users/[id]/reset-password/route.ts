import { NextResponse } from "next/server";

import { newAdminPasswordSchema, validatePermanentAdminPassword } from "@/lib/auth/admin-auth-validation";
import { canResetAdminAccountPassword } from "@/lib/auth/admin-account-policy";
import { invalidateOutstandingAdminRecoveryOtps } from "@/lib/auth/admin-recovery-state";
import { requireRole } from "@/lib/auth/authorization";
import { hashStudentPassword } from "@/lib/auth/student-password";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await requireRole(["SUPER_ADMIN"]);
    const { id } = await context.params;

    if (!canResetAdminAccountPassword(session.user.role, session.user.id, id)) {
      return NextResponse.json(
        { error: "برای تغییر رمز حساب فعلی خود از بخش تغییر رمز عبور استفاده کنید." },
        { status: 400 },
      );
    }

    const parsed = newAdminPasswordSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "رمز موقت معتبر نیست." },
        { status: 400 },
      );
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        staff: { select: { nationalId: true } },
      },
    });
    if (!target) {
      return NextResponse.json({ error: "حساب کاربری یافت نشد." }, { status: 404 });
    }
    if (!target.staff?.nationalId) {
      return NextResponse.json(
        { error: "برای این حساب کد ملی معتبر ثبت نشده است." },
        { status: 400 },
      );
    }

    const passwordError = validatePermanentAdminPassword(
      parsed.data.password,
      target.staff.nationalId,
    );
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const passwordHash = await hashStudentPassword(parsed.data.password);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: {
          passwordHash,
          mustChangePassword: true,
          sessionVersion: { increment: 1 },
        },
      });
      await invalidateOutstandingAdminRecoveryOtps(tx, target.id);
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    if (status === 500) console.error("Administrative password reset failed internally.");
    return NextResponse.json(
      {
        error:
          status === 403
            ? "فقط مدیر ارشد می‌تواند رمز کاربران را بازنشانی کند."
            : status === 401
              ? "ابتدا وارد حساب مدیر ارشد شوید."
              : "بازنشانی رمز عبور انجام نشد.",
      },
      { status },
    );
  }
}
