import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/authorization";
import { normalizeImageReference } from "@/lib/media/image-reference";
import { promotePendingImage, rollbackPromotedImage } from "@/lib/media/image-storage";
import { prisma } from "@/lib/prisma";
import { galleryItemSchema } from "@/lib/validation/gallery";

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const activeOnly = searchParams.get("activeOnly") !== "false";
    if (!activeOnly) await requirePermission("gallery.manage");

    const items = await prisma.galleryItem.findMany({
      where: {
        ...(activeOnly ? { isActive: true } : {}),
        ...(searchParams.get("category") ? { category: searchParams.get("category")! } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(items);
  } catch (error) {
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 401 ? "احراز هویت الزامی است." : status === 403 ? "مجوز مدیریت گالری را ندارید." : "خطا در دریافت گالری" }, { status });
  }
}

export async function POST(request: NextRequest) {
  let promotedImage: string | null = null;
  try {
    await requirePermission("gallery.manage");
    const parsed = galleryItemSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات تصویر معتبر نیست.", details: parsed.error.flatten().fieldErrors }, { status: 400 });

    const imageUrl = normalizeImageReference(parsed.data.imageUrl, "gallery");
    if (!imageUrl) return NextResponse.json({ error: "آدرس تصویر باید یک URL معتبر HTTP/HTTPS یا تصویر بارگذاری‌شده گالری باشد." }, { status: 400 });
    if (await promotePendingImage(imageUrl, "gallery")) promotedImage = imageUrl;

    const item = await prisma.galleryItem.create({
      data: {
        ...parsed.data,
        imageUrl,
        description: parsed.data.description || null,
        isActive: parsed.data.isActive ?? true,
      },
    });
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    if (promotedImage) await rollbackPromotedImage(promotedImage, "gallery");
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 401 ? "احراز هویت الزامی است." : status === 403 ? "مجوز مدیریت گالری را ندارید." : "خطا در ایجاد تصویر" }, { status });
  }
}
