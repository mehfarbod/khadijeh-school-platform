import { NextResponse } from "next/server";

import { requireRole } from "@/lib/auth/authorization";
import {
  newStudentPasswordSchema,
  validatePermanentStudentPassword,
} from "@/lib/auth/student-auth-validation";
import { hashStudentPassword } from "@/lib/auth/student-password";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const temporaryStudentPasswordSchema = newStudentPasswordSchema.refine(
  (value) => value.password.replace(/\s/g, "").length >= 8,
  {
    path: ["password"],
    message: "رمز موقت باید حداقل ۸ نویسه غیرخالی داشته باشد.",
  },
);

export async function POST(request: Request, context: RouteContext) {
  try {
    await requireRole(["SUPER_ADMIN"]);
    const { id } = await context.params;
    const parsed = temporaryStudentPasswordSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "رمز موقت معتبر نیست." },
        { status: 400 },
      );
    }

    const student = await prisma.student.findUnique({
      where: { id },
      select: { id: true, nationalId: true },
    });
    if (!student) {
      return NextResponse.json({ error: "دانش‌آموز یافت نشد." }, { status: 404 });
    }
    if (!student.nationalId) {
      return NextResponse.json(
        { error: "برای این دانش‌آموز کد ملی معتبر ثبت نشده است." },
        { status: 400 },
      );
    }

    const passwordError = validatePermanentStudentPassword(
      parsed.data.password,
      student.nationalId,
    );
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const passwordHash = await hashStudentPassword(parsed.data.password);
    await prisma.$transaction(async (tx) => {
      await tx.studentAccount.upsert({
        where: { studentId: student.id },
        create: {
          studentId: student.id,
          passwordHash,
          mustChangePassword: true,
          isActive: true,
        },
        update: {
          passwordHash,
          mustChangePassword: true,
          sessionVersion: { increment: 1 },
        },
      });
      await tx.studentOtp.updateMany({
        where: { studentId: student.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    if (status === 500) console.error("Student password reset by administrator failed internally.");
    return NextResponse.json(
      {
        error:
          status === 403
            ? "فقط مدیر ارشد می‌تواند رمز دانش‌آموزان را بازنشانی کند."
            : status === 401
              ? "ابتدا وارد حساب مدیر ارشد شوید."
              : "بازنشانی رمز عبور دانش‌آموز انجام نشد.",
      },
      { status },
    );
  }
}
