import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/authorization";
import {
  mediaErrorResponse,
  requestExceedsImageLimit,
  storeImage,
} from "@/lib/media/image-storage";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    await requirePermission("programs.manage");
    if (requestExceedsImageLimit(request)) {
      return NextResponse.json({ error: "حجم درخواست بیش از حد مجاز است." }, { status: 413 });
    }
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "فایل تصویر ارسال نشده است." }, { status: 400 });
    }
    const stored = await storeImage(file, "programs");
    return NextResponse.json({ url: stored.publicPath }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "مجوز بارگذاری فایل را ندارید." }, { status: 403 });
    const response = mediaErrorResponse(error);
    console.error("POST /api/uploads failed", { code: response.code });
    return NextResponse.json({ error: response.message }, { status: response.status });
  }
}
