import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireMessageDepartmentAccess } from "@/lib/auth/message-permissions";
import { rateLimit } from "@/lib/security/rate-limit";
import { NextRequest } from "next/server";
import { createContactMessageSchema } from "@/lib/validation/contact-message";

export async function GET() {
  try {
    const { departments, unrestricted } = await requireMessageDepartmentAccess();
    const messages = await prisma.contactMessage.findMany({
      where: unrestricted ? undefined : { department: { in: departments } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(messages);
  } catch (error) {
    console.error("GET /api/contact-messages error:", error);
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "شما مجوز مشاهده پیام‌ها را ندارید." }, { status: 403 });
    return NextResponse.json({ error: "خطا در دریافت پیام‌ها" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const limit = rateLimit(request, "public:contact-message", { limit: 5, windowMs: 60 * 60 * 1000 });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "تعداد پیام‌های ارسالی بیش از حد مجاز است. لطفاً بعداً دوباره تلاش کنید." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    const result = createContactMessageSchema.safeParse(await request.json());
    if (!result.success) return NextResponse.json({ error: "اطلاعات واردشده معتبر نیست.", details: result.error.flatten().fieldErrors }, { status: 400 });

    const data = result.data;
    const message = await prisma.contactMessage.create({
      data: {
        name: data.name,
        phone: data.phone ?? null,
        department: data.department,
        subject: data.subject || null,
        message: data.message,
        isRead: false,
      },
    });
    return NextResponse.json(message, { status: 201 });
  } catch (error) {
    console.error("POST /api/contact-messages error:", error);
    return NextResponse.json({ error: "خطا در ثبت پیام" }, { status: 500 });
  }
}
