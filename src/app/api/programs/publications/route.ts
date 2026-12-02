import { NextRequest, NextResponse } from "next/server";

import { requirePermission } from "@/lib/auth/authorization";
import { normalizeImageReference, parseLocalImagePath } from "@/lib/media/image-reference";
import { promotePendingImage, rollbackPromotedImage } from "@/lib/media/image-storage";
import { prisma } from "@/lib/prisma";
import {
  SCHOOL_GROUP_PROGRAM_TYPES,
  schoolGroupPublicationCreateSchema,
} from "@/lib/validation/school-group-publication";

const isSchoolGroupType = (value: string) =>
  SCHOOL_GROUP_PROGRAM_TYPES.includes(value as (typeof SCHOOL_GROUP_PROGRAM_TYPES)[number]);

export async function GET(request: NextRequest) {
  try {
    const params = new URL(request.url).searchParams;
    const programId = params.get("programId")?.trim();
    const includeDrafts = params.get("includeDrafts") === "true";
    const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(params.get("pageSize") || "10", 10) || 10));
    if (!programId) return NextResponse.json({ error: "شناسه گروه الزامی است." }, { status: 400 });
    if (includeDrafts) await requirePermission("programs.manage");

    const program = await prisma.educationalProgram.findUnique({
      where: { id: programId },
      select: { id: true, type: true, isActive: true },
    });
    if (!program || !isSchoolGroupType(program.type) || (!includeDrafts && !program.isActive)) {
      return NextResponse.json({ error: "گروه موردنظر پیدا نشد." }, { status: 404 });
    }

    const where = { programId, ...(includeDrafts ? {} : { status: "PUBLISHED" as const }) };
    const [items, total] = await prisma.$transaction([
      prisma.schoolGroupPublication.findMany({
        where,
        orderBy: [{ displayOrder: "asc" }, { heldOn: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.schoolGroupPublication.count({ where }),
    ]);
    return NextResponse.json({ items, pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت محتوای گروه‌ها را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "دریافت محتوای گروه انجام نشد." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requirePermission("programs.manage");
    const parsed = schoolGroupPublicationCreateSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات محتوا معتبر نیست.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    const program = await prisma.educationalProgram.findUnique({ where: { id: parsed.data.programId }, select: { type: true } });
    if (!program || !isSchoolGroupType(program.type)) return NextResponse.json({ error: "گروه انتخاب‌شده معتبر نیست." }, { status: 400 });
    const normalizedImageUrls = parsed.data.imageUrls.map((imageUrl) => normalizeImageReference(imageUrl, "programs"));
    if (normalizedImageUrls.some((imageUrl) => !imageUrl || !parseLocalImagePath(imageUrl))) return NextResponse.json({ error: "تصاویر گزارش معتبر نیستند." }, { status: 400 });
    const imageUrls = normalizedImageUrls as string[];
    const promoted: string[] = [];
    let item;
    try {
      for (const imageUrl of imageUrls) if (await promotePendingImage(imageUrl, "programs")) promoted.push(imageUrl);
      item = await prisma.schoolGroupPublication.create({
        data: {
          ...parsed.data,
          imageUrls,
          heldOn: parsed.data.heldOn ? new Date(parsed.data.heldOn) : null,
        },
      });
    } catch (error) {
      await Promise.all(promoted.map((imageUrl) => rollbackPromotedImage(imageUrl, "programs")));
      throw error;
    }
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مدیریت محتوای گروه‌ها را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "ثبت محتوای گروه انجام نشد." }, { status: 500 });
  }
}
