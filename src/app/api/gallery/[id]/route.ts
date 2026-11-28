import { NextRequest, NextResponse } from "next/server";

import { requirePermission } from "@/lib/auth/authorization";
import { normalizeImageReference } from "@/lib/media/image-reference";
import { promotePendingImage, rollbackPromotedImage } from "@/lib/media/image-storage";
import { prisma } from "@/lib/prisma";
import { galleryItemSchema } from "@/lib/validation/gallery";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  let promotedImage: string | null = null;
  try {
    await requirePermission("gallery.manage");
    const { id } = await context.params;
    const parsed = galleryItemSchema.partial().safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "اطلاعات تصویر معتبر نیست.", details: parsed.error.flatten().fieldErrors }, { status: 400 });

    const imageUrl = parsed.data.imageUrl === undefined
      ? undefined
      : normalizeImageReference(parsed.data.imageUrl, "gallery");
    if (parsed.data.imageUrl !== undefined && !imageUrl) {
      return NextResponse.json({ error: "آدرس تصویر باید یک URL معتبر HTTP/HTTPS یا تصویر بارگذاری‌شده گالری باشد." }, { status: 400 });
    }
    if (imageUrl && await promotePendingImage(imageUrl, "gallery")) promotedImage = imageUrl;

    const item = await prisma.galleryItem.update({
      where: { id },
      data: { ...parsed.data, ...(imageUrl ? { imageUrl } : {}) },
    });
    return NextResponse.json(item);
  } catch (error) {
    if (promotedImage) await rollbackPromotedImage(promotedImage, "gallery");
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 401 ? "احراز هویت الزامی است." : status === 403 ? "مجوز مدیریت گالری را ندارید." : "خطا در ویرایش تصویر" }, { status });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    await requirePermission("gallery.manage");
    const { id } = await context.params;
    await prisma.galleryItem.delete({ where: { id } });
    // The referenced file is deliberately retained for recovery and shared-reference safety.
    return NextResponse.json({ message: "تصویر حذف شد." });
  } catch (error) {
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 401 ? "احراز هویت الزامی است." : status === 403 ? "مجوز مدیریت گالری را ندارید." : "خطا در حذف تصویر" }, { status });
  }
}
