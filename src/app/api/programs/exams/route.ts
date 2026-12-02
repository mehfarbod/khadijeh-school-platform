import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/authorization";
import { normalizeImageReference } from "@/lib/media/image-reference";
import { promotePendingImage, rollbackPromotedImage } from "@/lib/media/image-storage";

const entrySchema = z.object({
  academicYearId: z.string().trim().min(1, "سال تحصیلی الزامی است."),
  classId: z.string().trim().min(1, "انتخاب کلاس الزامی است."),
  subject: z.string().trim().min(1).max(100),
  date: z.string().trim().min(1).max(30),
  time: z.string().trim().max(20).optional(),
  grade: z.enum(["10", "11", "12"], { message: "پایه تحصیلی معتبر نیست." }),
});

const schema = z.object({
  imageUrl: z.string().trim().max(1000).optional(),
  isActive: z.boolean().default(true),
  entries: z.array(entrySchema).default([]),
});

export async function GET(request: NextRequest) {
  try {
    const params = new URL(request.url).searchParams;
    const activeOnly = params.get("activeOnly") !== "false";
    const grade = params.get("grade");
    const classId = params.get("classId");

    if (!activeOnly) await requirePermission("programs.manage");

    const program = await prisma.educationalProgram.findUnique({
      where: { type: "exams" },
      include: {
        examSchedule: {
          include: {
            entries: {
              include: { class: { select: { id: true, name: true, grade: true, academicYearId: true } } },
              orderBy: { date: "asc" },
            },
          },
        },
      },
    });

    if (!program) return NextResponse.json({ error: "برنامه امتحانات یافت نشد." }, { status: 404 });
    if (activeOnly && (!program.isActive || !program.examSchedule?.isActive)) {
      return NextResponse.json({ program, schedule: null });
    }

    const schedule = program.examSchedule
      ? {
          ...program.examSchedule,
          entries: program.examSchedule.entries.filter(
            (entry) => (!grade || entry.grade === grade) && (!classId || entry.classId === classId),
          ),
        }
      : null;

    return NextResponse.json({ program, schedule });
  } catch (error) {
    console.error("GET /api/programs/exams error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت برنامه‌های آموزشی را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در دریافت برنامه امتحانات." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return save(request);
}

export async function PATCH(request: NextRequest) {
  return save(request);
}

async function save(request: NextRequest) {
  let promotedImage: string | null = null;
  try {
    await requirePermission("programs.manage");
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات برنامه امتحانات معتبر نیست.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    const rawImageUrl = parsed.data.imageUrl?.trim();
    const imageUrl = rawImageUrl ? normalizeImageReference(rawImageUrl, "programs") : null;
    if (rawImageUrl && !imageUrl) return NextResponse.json({ error: "آدرس تصویر برنامه معتبر نیست." }, { status: 400 });

    const program = await prisma.educationalProgram.findUnique({ where: { type: "exams" } });
    if (!program) return NextResponse.json({ error: "تعریف برنامه امتحانات پیدا نشد." }, { status: 404 });

    const classIds = [...new Set(parsed.data.entries.map((entry) => entry.classId))];
    const classes = await prisma.class.findMany({
      where: { id: { in: classIds } },
      select: { id: true, name: true, grade: true, academicYearId: true, isActive: true },
    });
    const classesById = new Map(classes.map((item) => [item.id, item]));
    const invalidClass = parsed.data.entries.some((entry) => {
      const selectedClass = classesById.get(entry.classId);
      return !selectedClass || !selectedClass.isActive || selectedClass.academicYearId !== entry.academicYearId || selectedClass.grade !== entry.grade;
    });
    if (invalidClass) {
      return NextResponse.json({ error: "کلاس انتخاب‌شده با سال تحصیلی و پایه برنامه امتحانی مطابقت ندارد یا غیرفعال است." }, { status: 400 });
    }
    if (imageUrl && await promotePendingImage(imageUrl, "programs")) promotedImage = imageUrl;

    const schedule = await prisma.$transaction(async (tx) => {
      const saved = await tx.examSchedule.upsert({
        where: { programId: program.id },
        create: { programId: program.id, imageUrl, isActive: parsed.data.isActive },
        update: { imageUrl, isActive: parsed.data.isActive },
      });

      await tx.examScheduleEntry.deleteMany({ where: { scheduleId: saved.id } });
      if (parsed.data.entries.length) {
        await tx.examScheduleEntry.createMany({
          data: parsed.data.entries.map(({ academicYearId: _academicYearId, ...entry }) => ({
            ...entry,
            className: classesById.get(entry.classId)!.name,
            scheduleId: saved.id,
          })),
        });
      }

      return tx.examSchedule.findUnique({ where: { id: saved.id }, include: { entries: true } });
    });

    return NextResponse.json(schedule);
  } catch (error) {
    if (promotedImage) await rollbackPromotedImage(promotedImage, "programs");
    console.error("SAVE /api/programs/exams error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت برنامه‌های آموزشی را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "ذخیره برنامه امتحانات با خطا مواجه شد." }, { status: 500 });
  }
}
