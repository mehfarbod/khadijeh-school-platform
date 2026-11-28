import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { parseAparatVideoUrl } from "@/lib/media/aparat";
import { prisma } from "@/lib/prisma";

const metadataSchema = z.object({
  title: z.string().trim().min(2).max(200),
  subject: z.string().trim().min(1).max(100),
  grade: z.enum(["grade-10", "grade-11", "grade-12"]),
  duration: z.string().trim().min(1).max(30),
  instructor: z.string().trim().min(2).max(150),
  isActive: z.boolean().default(true),
});

const aparatUrlSchema = z.string().trim().max(500).superRefine((value, context) => {
  if (!parseAparatVideoUrl(value)) {
    context.addIssue({ code: "custom", message: "آدرس ویدئو باید یک لینک معتبر Aparat باشد." });
  }
});

const createVideoSchema = metadataSchema.extend({ videoUrl: aparatUrlSchema });
const updateVideoSchema = metadataSchema.partial().extend({ videoUrl: aparatUrlSchema.optional() });

function slugify(value: string) {
  return value.trim().toLowerCase()
    .replace(/[\u200c\s]+/g, "-")
    .replace(/[^\u0600-\u06ff\u0750-\u077f\w-]/g, "")
    .replace(/-+/g, "-").replace(/^-|-$/g, "");
}

async function uniqueSlug(title: string) {
  const base = slugify(title) || `video-${Date.now()}`;
  let slug = base;
  let n = 2;
  while (await prisma.educationalVideo.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${n++}`;
  }
  return slug;
}

function videoResponse<T extends { videoUrl: string }>(video: T) {
  return { ...video, embedUrl: parseAparatVideoUrl(video.videoUrl)?.embedUrl ?? null };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("activeOnly") !== "false";
    const slug = searchParams.get("slug");
    const grade = searchParams.get("grade");
    const subject = searchParams.get("subject");

    if (!activeOnly) await requirePermission("videos.view");

    const videos = await prisma.educationalVideo.findMany({
      where: {
        ...(activeOnly ? { isActive: true } : {}),
        ...(grade ? { grade } : {}),
        ...(subject ? { subject } : {}),
        ...(slug ? { slug } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    if (slug) {
      if (!videos[0]) return NextResponse.json({ error: "ویدئو پیدا نشد." }, { status: 404 });
      return NextResponse.json(videoResponse(videos[0]));
    }
    return NextResponse.json(videos.map(videoResponse));
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مشاهده ویدئوها را ندارید." }, { status: 403 });
    console.error("GET /api/videos failed");
    return NextResponse.json({ error: "خطا در دریافت ویدئوها." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("videos.create");
    const parsed = createVideoSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات ویدئو معتبر نیست.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    const aparat = parseAparatVideoUrl(parsed.data.videoUrl)!;
    const video = await prisma.educationalVideo.create({
      data: {
        ...parsed.data,
        videoUrl: aparat.canonicalUrl,
        slug: await uniqueSlug(parsed.data.title),
        createdById: user.user.id,
      },
    });
    return NextResponse.json(videoResponse(video), { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز افزودن ویدئو را ندارید." }, { status: 403 });
    console.error("POST /api/videos failed");
    return NextResponse.json({ error: "افزودن ویدئو با خطا مواجه شد." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requirePermission("videos.edit_all");
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "شناسه ویدئو الزامی است." }, { status: 400 });

    const parsed = updateVideoSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "اطلاعات ویدئو معتبر نیست.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    const data = {
      ...parsed.data,
      ...(parsed.data.videoUrl ? { videoUrl: parseAparatVideoUrl(parsed.data.videoUrl)!.canonicalUrl } : {}),
    };
    const video = await prisma.educationalVideo.update({ where: { id }, data });
    return NextResponse.json(videoResponse(video));
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز ویرایش ویدئو را ندارید." }, { status: 403 });
    console.error("PATCH /api/videos failed");
    return NextResponse.json({ error: "ویرایش ویدئو با خطا مواجه شد." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requirePermission("videos.edit_all");
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "شناسه ویدئو الزامی است." }, { status: 400 });

    const existing = await prisma.educationalVideo.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "ویدئو پیدا نشد." }, { status: 404 });

    await prisma.educationalVideo.delete({ where: { id } });
    return NextResponse.json({ message: "ویدئو حذف شد." });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز حذف ویدئو را ندارید." }, { status: 403 });
    console.error("DELETE /api/videos failed");
    return NextResponse.json({ error: "حذف ویدئو با خطا مواجه شد." }, { status: 500 });
  }
}
