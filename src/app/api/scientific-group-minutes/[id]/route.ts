import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/authorization";
import { prisma } from "@/lib/prisma";
import { normalizeImageReference, parseLocalImagePath } from "@/lib/media/image-reference";
import { promotePendingImage, rollbackPromotedImage } from "@/lib/media/image-storage";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({ title: z.string().trim().min(2).max(200).optional(), heldOn: z.string().datetime().nullable().optional(), topics: z.string().trim().max(5000).nullable().optional(), decisions: z.string().trim().max(5000).nullable().optional(), followUpActions: z.string().trim().max(5000).nullable().optional(), responsiblePerson: z.string().trim().max(200).nullable().optional(), content: z.string().trim().max(20000).nullable().optional(), imageUrls: z.array(z.string().trim().max(1000)).max(8).optional(), isPublished: z.boolean().optional() });

export async function PATCH(request: NextRequest, context: Context) {
  try {
    await requirePermission("programs.manage");
    const result = schema.safeParse(await request.json());
    if (!result.success) return NextResponse.json({ error: "اطلاعات صورت‌جلسه معتبر نیست.", details: result.error.flatten().fieldErrors }, { status: 400 });
    const { id } = await context.params;
    const data = result.data;
    const existing = await prisma.scientificGroupMinute.findUnique({ where: { id }, select: { content: true, imageUrls: true } });
    if (!existing) return NextResponse.json({ error: "صورت‌جلسه یافت نشد." }, { status: 404 });
    const normalizedImageUrls = data.imageUrls === undefined ? existing.imageUrls : data.imageUrls.map((imageUrl) => normalizeImageReference(imageUrl, "scientific-groups"));
    if (normalizedImageUrls.some((imageUrl) => !imageUrl || !parseLocalImagePath(imageUrl))) return NextResponse.json({ error: "تصاویر صورت‌جلسه معتبر نیستند." }, { status: 400 });
    const imageUrls = normalizedImageUrls as string[];
    const content = data.content === undefined ? existing.content : data.content || null;
    if (!content && imageUrls.length === 0) return NextResponse.json({ error: "متن یا تصویر صورت‌جلسه الزامی است." }, { status: 400 });
    const promoted: string[] = [];
    try {
      for (const imageUrl of imageUrls) if (await promotePendingImage(imageUrl, "scientific-groups")) promoted.push(imageUrl);
      return NextResponse.json(await prisma.scientificGroupMinute.update({ where: { id }, data: { ...data, content, imageUrls, ...(data.heldOn !== undefined && { heldOn: data.heldOn ? new Date(data.heldOn) : null }), ...(data.topics !== undefined && { topics: data.topics || null }), ...(data.decisions !== undefined && { decisions: data.decisions || null }), ...(data.followUpActions !== undefined && { followUpActions: data.followUpActions || null }), ...(data.responsiblePerson !== undefined && { responsiblePerson: data.responsiblePerson || null }) } }));
    } catch (error) {
      await Promise.all(promoted.map((imageUrl) => rollbackPromotedImage(imageUrl, "scientific-groups")));
      throw error;
    }
  } catch (error) {
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? "مجوز مدیریت گروه‌های علمی را ندارید." : "خطا در ویرایش صورت‌جلسه" }, { status });
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  try {
    await requirePermission("programs.manage");
    const { id } = await context.params;
    await prisma.scientificGroupMinute.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? "مجوز مدیریت گروه‌های علمی را ندارید." : "خطا در حذف صورت‌جلسه" }, { status });
  }
}
