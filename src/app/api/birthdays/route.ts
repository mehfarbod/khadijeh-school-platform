import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/authorization";
import { getCurrentStudentEnrollment } from "@/lib/student-current-grade";
import { isBirthdayToday } from "@/lib/birthday-date";

const createBirthdaySchema = z.object({
  firstName: z.string().trim().min(1, "نام الزامی است.").max(100),
  grade: z.string().trim().min(1, "پایه تحصیلی الزامی است.").max(50),
  birthday: z.string().trim().min(1, "تاریخ تولد الزامی است.").max(20),
  photo: z.string().trim().max(2000).nullable().optional(),
  isVisible: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("activeOnly") !== "false";

    if (!activeOnly) {
      await requirePermission("birthdays.manage");
    }

    const [students, staff, manual] = await Promise.all([
      prisma.student.findMany({
        where: {
          isActive: true,
          isBirthdayVisible: true,
          birthday: { not: null },
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          birthday: true,
          photo: true,
          isBirthdayVisible: true,
          enrollments: {
            where: { academicYear: { isCurrent: true } },
            select: {
              grade: true,
              academicYear: { select: { isCurrent: true } },
            },
          },
        },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      }),
      activeOnly
        ? prisma.staff.findMany({
            where: {
              isActive: true,
              birthDate: { not: null },
            },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              birthDate: true,
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
          })
        : Promise.resolve([]),
      prisma.birthday.findMany({
        where: activeOnly ? { isVisible: true, studentId: null } : undefined,
        orderBy: { birthday: "asc" },
      }),
    ]);

    const studentBirthdays = students
      .filter((student) => !activeOnly || isBirthdayToday(student.birthday))
      .map((student) => {
        const enrollment = getCurrentStudentEnrollment(student.enrollments);

        if (activeOnly) {
          return {
            id: student.id,
            type: "student" as const,
            firstName: student.firstName,
            lastName: student.lastName,
            grade: enrollment?.grade ?? "—",
          };
        }

        return {
          id: student.id,
          type: "student" as const,
          firstName: student.firstName,
          lastName: student.lastName,
          grade: enrollment?.grade ?? "—",
          birthday: student.birthday,
          photo: student.photo,
          isVisible: student.isBirthdayVisible,
        };
      });

    const staffBirthdays = staff
      .filter((member) => isBirthdayToday(member.birthDate))
      .map((member) => ({
        id: member.id,
        type: "staff" as const,
        firstName: member.firstName,
        lastName: member.lastName,
        grade: "کادر مدرسه",
      }));

    const manualBirthdays = manual
      .filter((item) => !activeOnly || isBirthdayToday(
        item.birthday ? new Date(item.birthday) : null,
      ))
      .map((item) => {
        if (activeOnly) {
          return {
            id: item.id,
            type: "manual" as const,
            firstName: item.firstName,
            lastName: "",
            grade: item.grade,
          };
        }

        return {
          id: item.id,
          type: "manual" as const,
          firstName: item.firstName,
          lastName: "",
          grade: item.grade,
          birthday: item.birthday,
          photo: item.photo,
          isVisible: item.isVisible,
        };
      });

    return NextResponse.json([
      ...studentBirthdays,
      ...staffBirthdays,
      ...manualBirthdays,
    ]);
  } catch (error) {
    console.error("GET /api/birthdays error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN")
      return NextResponse.json({ error: "شما مجوز مدیریت تولدها را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در دریافت تولدها" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requirePermission("birthdays.manage");

    const result = createBirthdaySchema.safeParse(await request.json());

    if (!result.success) {
      return NextResponse.json(
        { error: "اطلاعات واردشده معتبر نیست.", details: result.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const data = result.data;
    const birthday = await prisma.birthday.create({
      data: {
        firstName: data.firstName,
        grade: data.grade,
        birthday: data.birthday,
        photo: data.photo || null,
        isVisible: data.isVisible ?? true,
      },
    });

    return NextResponse.json(birthday, { status: 201 });
  } catch (error) {
    console.error("POST /api/birthdays error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN")
      return NextResponse.json({ error: "شما مجوز انجام این عملیات را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در ایجاد تولد" }, { status: 500 });
  }
}
