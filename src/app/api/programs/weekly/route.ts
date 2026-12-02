import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/authorization";
import { normalizeImageReference } from "@/lib/media/image-reference";
import { promotePendingImage, rollbackPromotedImage } from "@/lib/media/image-storage";

const entrySchema = z.object({
  academicYearId: z.string().trim().min(1, "سال تحصیلی الزامی است."),
  classId: z.string().trim().min(1, "انتخاب کلاس الزامی است."),
  day: z.string().trim().min(1).max(30),
  startTime: z.string().trim().min(1).max(20),
  endTime: z.string().trim().max(20).optional(),
  subject: z.string().trim().min(1).max(100),
  teacher: z.string().trim().max(150).optional(),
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
    const classId = params.get("classId");
    const className = params.get("className");

    if (!activeOnly) await requirePermission("programs.manage");

    const program = await prisma.educationalProgram.findUnique({
      where: { type: "weekly" },
      include: {
        weeklySchedule: {
          include: {
            entries: {
              include: { class: { select: { id: true, name: true, grade: true, academicYearId: true } } },
              orderBy: [{ className: "asc" }, { day: "asc" }, { startTime: "asc" }],
            },
          },
        },
      },
    });

    if (!program) return NextResponse.json({ error: "برنامه هفتگی یافت نشد." }, { status: 404 });
    if (activeOnly && (!program.isActive || !program.weeklySchedule?.isActive)) {
      return NextResponse.json({ program, schedule: null });
    }

    const schedule = program.weeklySchedule
      ? {
          ...program.weeklySchedule,
          entries: classId
            ? program.weeklySchedule.entries.filter((entry) => entry.classId === classId)
            : className
              ? program.weeklySchedule.entries.filter((entry) => entry.className === className)
              : program.weeklySchedule.entries,
        }
      : null;

    return NextResponse.json({ program, schedule });
  } catch (error) {
    console.error("GET /api/programs/weekly error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت برنامه‌های آموزشی را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در دریافت برنامه هفتگی." }, { status: 500 });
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
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات برنامه هفتگی معتبر نیست.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    const rawImageUrl = parsed.data.imageUrl?.trim();
    const imageUrl = rawImageUrl ? normalizeImageReference(rawImageUrl, "programs") : null;
    if (rawImageUrl && !imageUrl) return NextResponse.json({ error: "آدرس تصویر برنامه معتبر نیست." }, { status: 400 });

    const program = await prisma.educationalProgram.findUnique({ where: { type: "weekly" } });
    if (!program) return NextResponse.json({ error: "تعریف برنامه هفتگی پیدا نشد." }, { status: 404 });

    const classIds = [...new Set(parsed.data.entries.map((entry) => entry.classId))];
    const classes = await prisma.class.findMany({
      where: { id: { in: classIds } },
      select: { id: true, name: true, academicYearId: true, isActive: true },
    });
    const classesById = new Map(classes.map((item) => [item.id, item]));
    const invalidClass = parsed.data.entries.some((entry) => {
      const selectedClass = classesById.get(entry.classId);
      return !selectedClass || !selectedClass.isActive || selectedClass.academicYearId !== entry.academicYearId;
    });
    if (invalidClass) {
      return NextResponse.json({ error: "کلاس انتخاب‌شده با سال تحصیلی برنامه هفتگی مطابقت ندارد یا غیرفعال است." }, { status: 400 });
    }

    const duplicateSlots = new Set<string>();
    for (const entry of parsed.data.entries) {
      const key = `${entry.classId}:${entry.day}:${entry.startTime}`;
      if (duplicateSlots.has(key)) {
        return NextResponse.json({ error: "برای یک کلاس، روز و ساعت شروع تکراری ثبت شده است." }, { status: 409 });
      }
      duplicateSlots.add(key);
    }
    if (imageUrl && await promotePendingImage(imageUrl, "programs")) promotedImage = imageUrl;

    const schedule = await prisma.$transaction(async (tx) => {
      const saved = await tx.weeklySchedule.upsert({
        where: { programId: program.id },
        create: { programId: program.id, imageUrl, isActive: parsed.data.isActive },
        update: { imageUrl, isActive: parsed.data.isActive },
      });

      await tx.weeklyScheduleEntry.deleteMany({ where: { scheduleId: saved.id } });
      if (parsed.data.entries.length) {
        await tx.weeklyScheduleEntry.createMany({
          data: parsed.data.entries.map(({ academicYearId: _academicYearId, ...entry }) => ({
            ...entry,
            className: classesById.get(entry.classId)!.name,
            scheduleId: saved.id,
          })),
        });
      }

      return tx.weeklySchedule.findUnique({ where: { id: saved.id }, include: { entries: true } });
    });

    return NextResponse.json(schedule);
  } catch (error) {
    if (promotedImage) await rollbackPromotedImage(promotedImage, "programs");
    console.error("SAVE /api/programs/weekly error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت برنامه‌های آموزشی را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "ذخیره برنامه هفتگی با خطا مواجه شد." }, { status: 500 });
  }
}
