import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertCanSubmitScientificGroupMinute } from "@/lib/auth/scientific-group-access";
import { normalizeImageReference, parseLocalImagePath } from "@/lib/media/image-reference";
import { promotePendingImage, rollbackPromotedImage } from "@/lib/media/image-storage";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({ title: z.string().trim().min(2).max(200), heldOn: z.string().datetime().nullable().optional(), topics: z.string().trim().max(5000).nullable().optional(), decisions: z.string().trim().max(5000).nullable().optional(), followUpActions: z.string().trim().max(5000).nullable().optional(), responsiblePerson: z.string().trim().max(200).nullable().optional(), content: z.string().trim().max(20000).nullable().optional(), imageUrls: z.array(z.string().trim().max(1000)).max(8).default([]), isPublished: z.boolean().optional() }).superRefine((data, ctx) => { if (!data.content && data.imageUrls.length === 0) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "متن یا تصویر صورت‌جلسه الزامی است.", path: ["content"] }); });

export async function POST(request: NextRequest, context: Context) {
  try {
    const result = schema.safeParse(await request.json());
    if (!result.success) return NextResponse.json({ error: "اطلاعات صورت‌جلسه معتبر نیست.", details: result.error.flatten().fieldErrors }, { status: 400 });
    const { id } = await context.params;
    const data = result.data;
    const access = await assertCanSubmitScientificGroupMinute(id);
    const normalizedImageUrls = data.imageUrls.map((imageUrl) => normalizeImageReference(imageUrl, "scientific-groups"));
    if (normalizedImageUrls.some((imageUrl) => !imageUrl || !parseLocalImagePath(imageUrl))) return NextResponse.json({ error: "تصاویر صورت‌جلسه معتبر نیستند." }, { status: 400 });
    const imageUrls = normalizedImageUrls as string[];
    const promoted: string[] = [];
    try {
      for (const imageUrl of imageUrls) if (await promotePendingImage(imageUrl, "scientific-groups")) promoted.push(imageUrl);
      return NextResponse.json(await prisma.scientificGroupMinute.create({ data: { groupId: id, title: data.title, heldOn: data.heldOn ? new Date(data.heldOn) : null, topics: data.topics || null, decisions: data.decisions || null, followUpActions: data.followUpActions || null, responsiblePerson: data.responsiblePerson || null, content: data.content || null, imageUrls, isPublished: access.canManage ? data.isPublished ?? false : false } }), { status: 201 });
    } catch (error) {
      await Promise.all(promoted.map((imageUrl) => rollbackPromotedImage(imageUrl, "scientific-groups")));
      throw error;
    }
  } catch (error) {
    const status = error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : error instanceof Error && error.message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: status === 403 ? "مجوز ثبت صورت‌جلسه برای این گروه را ندارید." : "خطا در ایجاد صورت‌جلسه" }, { status });
  }
}
