import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireRole } from "@/lib/auth/authorization";
import { hashStudentPassword } from "@/lib/auth/student-password";
import {
  iranianMobileSchema,
  iranianNationalIdSchema,
  optionalJalaliBirthdaySchema,
} from "@/lib/validation/student";
import { jalaliToGregorian } from "@/lib/date/jalali";
import {
  adminPasswordSchema,
  validatePermanentAdminPassword,
} from "@/lib/auth/admin-auth-validation";

const createStaffSchema = z.object({
  nationalId: iranianNationalIdSchema,

  firstName: z
    .string()
    .trim()
    .min(1, "نام الزامی است.")
    .max(100, "نام بیش از حد طولانی است."),

  lastName: z
    .string()
    .trim()
    .min(1, "نام خانوادگی الزامی است.")
    .max(100, "نام خانوادگی بیش از حد طولانی است."),

  position: z
    .string()
    .trim()
    .min(1, "سمت الزامی است.")
    .max(100, "سمت بیش از حد طولانی است."),

  subject: z
    .string()
    .trim()
    .max(150, "نام درس بیش از حد طولانی است.")
    .nullable()
    .optional(),

  category: z
    .string()
    .trim()
    .min(1, "دسته‌بندی الزامی است.")
    .max(100, "دسته‌بندی بیش از حد طولانی است."),

  bio: z
    .string()
    .trim()
    .max(3000, "شرح سوابق بیش از حد طولانی است.")
    .nullable()
    .optional(),

  education: z
    .string()
    .trim()
    .max(500, "مدرک تحصیلی بیش از حد طولانی است.")
    .nullable()
    .optional(),

  photo: z
    .string()
    .trim()
    .max(2000, "آدرس تصویر بیش از حد طولانی است.")
    .nullable()
    .optional(),

  phone: iranianMobileSchema,

  email: z
    .string()
    .trim()
    .email("ایمیل نامعتبر است.")
    .max(255, "ایمیل بیش از حد طولانی است.")
    .nullable()
    .optional(),

  birthDate: optionalJalaliBirthdaySchema,

  isActive: z.boolean().optional(),
  temporaryPassword: adminPasswordSchema,
});

export async function GET(request: NextRequest) {
  try {
    await requirePermission("staff.view");

    const { searchParams } = new URL(request.url);

    const category = searchParams.get("category");
    const activeOnly = searchParams.get("activeOnly") !== "false";

    const staff = await prisma.staff.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      where: {
        ...(activeOnly ? { isActive: true } : {}),
        ...(category ? { category } : {}),
      },
      orderBy: [
        { category: "asc" },
        { lastName: "asc" },
        { firstName: "asc" },
      ],
    });

    return NextResponse.json(staff);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    if (status === 500) console.error("Staff listing failed internally.");

    return NextResponse.json(
      {
        error:
          status === 401
            ? "ابتدا وارد حساب کاربری خود شوید."
            : status === 403
              ? "شما مجوز مشاهده اطلاعات کادر مدرسه را ندارید."
              : "خطا در دریافت اطلاعات کادر مدرسه",
      },
      { status },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"]);
    await requirePermission("staff.create");
    await requirePermission("users.create");

    const body = await request.json();

    const result = createStaffSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          error: result.error.issues[0]?.message ?? "اطلاعات واردشده معتبر نیست.",
          details: result.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = result.data;
    const passwordError = validatePermanentAdminPassword(
      data.temporaryPassword,
      data.nationalId,
    );
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const passwordHash = await hashStudentPassword(data.temporaryPassword);
    const isActive = data.isActive ?? true;
    const birthDate = data.birthDate
      ? new Date(jalaliToGregorian(data.birthDate))
      : null;

    const staff = await prisma.staff.create({
      data: {
        nationalId: data.nationalId,
        firstName: data.firstName,
        lastName: data.lastName,
        position: data.position,
        subject: data.subject || null,
        category: data.category,
        bio: data.bio || null,
        education: data.education || null,
        photo: data.photo || null,
        phone: data.phone,
        email: data.email || null,
        birthDate,
        isActive,
        user: {
          create: {
            name: `${data.firstName} ${data.lastName}`,
            email: data.email || null,
            passwordHash,
            mustChangePassword: true,
            role: data.position === "معلم" ? "TEACHER" : "STAFF",
            isActive,
          },
        },
      },
      include: {
        user: { select: { id: true, role: true, isActive: true } },
      },
    });

    return NextResponse.json(staff, { status: 201 });
  } catch (error) {
    console.error("Staff account provisioning failed internally.");

    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json(
        { error: "این کد ملی یا ایمیل قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "احراز هویت الزامی است." },
        { status: 401 }
      );
    }

    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "شما مجوز انجام این عملیات را ندارید." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: "خطا در ایجاد عضو کادر" },
      { status: 500 }
    );
  }
}
